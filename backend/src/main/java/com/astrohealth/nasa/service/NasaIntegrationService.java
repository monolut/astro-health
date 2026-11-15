package com.astrohealth.nasa.service;

import com.astrohealth.nasa.config.NasaProperties;
import com.astrohealth.nasa.dto.*;
import com.astrohealth.nasa.entity.*;
import com.astrohealth.nasa.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatusCode;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class NasaIntegrationService {
    private static final List<String> DONKI_TYPES = List.of("FLR", "CME", "GST", "SEP", "IPS");
    private static final Pattern ACCESSION = Pattern.compile("(?i)(?:OSD|GLDS)-?\\d+(?:\\.\\d+)?");
    private static final String OSDR_DOC = "https://visualization.osdr.nasa.gov/biodata/api/";
    private final RestClient nasaRestClient;
    private final NasaProperties properties;
    private final ObjectMapper objectMapper;
    private final NasaDonkiEventRepository eventRepository;
    private final NasaResearchStudyRepository studyRepository;
    private final NasaReferenceTopicRepository referenceTopicRepository;
    private final NasaSyncStateRepository stateRepository;

    public List<NasaReferenceTopicResponse> referenceTopics() {
        return referenceTopicRepository.findAllByOrderByCategoryAscIdAsc().stream()
                .map(topic -> new NasaReferenceTopicResponse(topic.getId(), topic.getCategory(), topic.getTitle(),
                        topic.getSummary(), topic.getRelevance(), topic.getLimitation(), topic.getSourceUrl(), topic.getSourceLabel()))
                .toList();
    }

    public List<NasaDonkiEventResponse> events(String type, Instant from, Instant to) {
        String normalized = type == null || type.isBlank() ? null : type.trim().toUpperCase(Locale.ROOT);
        if (normalized != null && !DONKI_TYPES.contains(normalized)) throw new IllegalArgumentException("Unsupported DONKI event type.");
        List<NasaDonkiEvent> rows;
        if (from != null || to != null) {
            Instant start = from == null ? Instant.EPOCH : from;
            Instant end = to == null ? Instant.now() : to;
            rows = normalized == null ? eventRepository.findTop200ByEventDateBetweenOrderByEventDateDesc(start, end) : eventRepository.findTop200ByEventTypeAndEventDateBetweenOrderByEventDateDesc(normalized, start, end);
        }
        else rows = normalized == null ? eventRepository.findTop200ByOrderByEventDateDesc() : eventRepository.findTop200ByEventTypeOrderByEventDateDesc(normalized);
        return rows.stream().map(this::eventResponse).toList();
    }

    public NasaDonkiEventResponse event(Long id) {
        return eventResponse(eventRepository.findById(id).orElseThrow(() -> new NoSuchElementException("NASA event not found.")));
    }

    public List<NasaResearchStudyResponse> studies(String q, String category, String mission, int page, int size) {
        return studyRepository.search(blankToNull(q), blankToNull(category), blankToNull(mission), PageRequest.of(page, Math.min(size, 100)))
                .map(this::studyResponse).getContent();
    }

    public NasaResearchStudyResponse study(String accession) {
        return studyResponse(studyRepository.findByAccession(normalizeAccession(accession)).orElseThrow(() -> new NoSuchElementException("NASA OSDR study not found.")));
    }

    public Optional<NasaSyncStatusResponse> syncStatus(String source) {
        return stateRepository.findById(source.toUpperCase(Locale.ROOT)).map(this::statusResponse);
    }

    @Scheduled(initialDelayString = "${app.nasa.donki-initial-delay-ms:45000}", fixedDelayString = "${app.nasa.donki-interval-ms:21600000}")
    public void scheduledDonkiSync() { if (properties.donkiEnabled()) syncDonki(); }

    @Scheduled(initialDelayString = "${app.nasa.osdr-initial-delay-ms:60000}", fixedDelayString = "${app.nasa.osdr-interval-ms:86400000}")
    public void scheduledOsdrSync() { if (properties.osdrEnabled()) syncOsdr(); }

    @Transactional
    public synchronized NasaSyncStatusResponse syncDonki() {
        Instant attempt = Instant.now();
        int imported = 0;
        try {
            LocalDate end = LocalDate.now(ZoneOffset.UTC), start = end.minusDays(30);
            for (String type : DONKI_TYPES) {
                UriComponentsBuilder request = UriComponentsBuilder.fromUriString(properties.donkiBaseUrl() + "/" + type)
                        .queryParam("startDate", start).queryParam("endDate", end);
                if (properties.apiKey() != null && !properties.apiKey().isBlank()) request.queryParam("api_key", properties.apiKey());
                URI uri = request.build().encode().toUri();
                String responseText = nasaRestClient.get().uri(uri).retrieve().onStatus(HttpStatusCode::isError, (req, res) -> { throw new IllegalStateException("NASA DONKI returned HTTP " + res.getStatusCode().value()); }).body(String.class);
                JsonNode response = responseText == null || responseText.isBlank() ? null : objectMapper.readTree(responseText);
                if (response == null || !response.isArray()) throw new IllegalStateException("NASA DONKI returned an unexpected response format.");
                for (JsonNode item : response) if (persistEvent(type, item)) imported++;
            }
            return recordSuccess("DONKI", attempt, imported);
        } catch (Exception exception) {
            return recordFailure("DONKI", safeError(exception));
        }
    }

    @Transactional
    public synchronized NasaSyncStatusResponse syncOsdr() {
        Instant attempt = Instant.now();
        try {
            // NASA's documented search endpoint supports bounded pages and returns dataset-level metadata.
            List<JsonNode> rows = new ArrayList<>();
            long total = 0;
            for (int offset = 0; offset < 1000; offset += 100) {
                URI uri = UriComponentsBuilder.fromUriString(properties.osdrBaseUrl())
                        .queryParam("term", "spaceflight").queryParam("from", offset).queryParam("size", 100)
                        .queryParam("type", "cgene").build().encode().toUri();
                String body = nasaRestClient.get().uri(uri).retrieve().onStatus(HttpStatusCode::isError, (req, res) -> { throw new IllegalStateException("NASA OSDR returned HTTP " + res.getStatusCode().value()); }).body(String.class);
                if (body == null || body.isBlank()) throw new IllegalStateException("NASA OSDR returned an empty response.");
                JsonNode root = objectMapper.readTree(body);
                JsonNode hits = root.path("hits");
                JsonNode searchRows = hits.path("hits");
                if (!searchRows.isArray()) throw new IllegalStateException("NASA OSDR returned an unexpected search format.");
                if (offset == 0) {
                    JsonNode totalNode = hits.path("total");
                    total = totalNode.isObject() ? totalNode.path("value").asLong() : totalNode.asLong();
                }
                for (JsonNode hit : searchRows) if (hit.path("_source").isObject()) rows.add(hit.path("_source"));
                if (searchRows.isEmpty() || offset + searchRows.size() >= total) break;
            }
            int imported = 0;
            Map<String, JsonNode> unique = new LinkedHashMap<>();
            for (JsonNode row : rows) {
                String accession = field(row, "Accession", "Study Identifier", "id.accession", "accession", "accession number", "dataset", "id");
                Matcher matcher = accession == null ? ACCESSION.matcher(row.toString()) : ACCESSION.matcher(accession);
                if (matcher.find()) unique.putIfAbsent(normalizeAccession(matcher.group()), row);
            }
            for (var entry : unique.entrySet()) if (persistStudy(entry.getKey(), entry.getValue())) imported++;
            return recordSuccess("OSDR", attempt, imported);
        } catch (Exception exception) {
            return recordFailure("OSDR", safeError(exception));
        }
    }

    private boolean persistEvent(String type, JsonNode node) {
        String id = field(node, switch (type) {
            case "FLR" -> new String[]{"flrID"}; case "CME" -> new String[]{"activityID"};
            case "GST" -> new String[]{"gstID"}; case "SEP" -> new String[]{"sepID"}; default -> new String[]{"eventId"};
        });
        if (id == null || id.isBlank()) return false;
        NasaDonkiEvent existing = eventRepository.findByEventTypeAndExternalId(type, id).orElse(null);
        String date = field(node, "beginTime", "startTime", "eventTime", "startDate");
        String peak = field(node, "peakTime");
        String end = field(node, "endTime");
        String classification = field(node, "classType", "type", "catalog");
        String title = type + (classification == null ? " space weather event" : " · " + classification);
        String sourceUrl = field(node, "link", "url");
        String associated = node.has("linkedEvents") && !node.get("linkedEvents").isNull() ? node.get("linkedEvents").toString() : null;
        NasaDonkiEvent event = existing == null ? NasaDonkiEvent.builder().eventType(type).externalId(id).build() : existing;
        event.setTitle(title); event.setEventDate(parseInstant(date)); event.setPeakTime(parseInstant(peak)); event.setEndTime(parseInstant(end));
        event.setClassification(classification); event.setLocation(field(node, "sourceLocation", "location"));
        event.setDescription(truncate(field(node, "note", "description"), 1000)); event.setAssociatedEvents(associated);
        event.setSourceUrl(sourceUrl); event.setRawPayload(node.toString()); event.setRetrievedAt(Instant.now()); eventRepository.save(event);
        return existing == null;
    }

    private boolean persistStudy(String accession, JsonNode row) {
        NasaResearchStudy existing = studyRepository.findByAccession(accession).orElse(null);
        String flat = row.toString();
        String title = field(row, "Study Title", "study.title", "study title", "title", "investigation.title");
        if (title == null || title.isBlank()) title = "NASA OSDR study " + accession;
        String category = categorize(flat);
        String mission = field(row, "Mission", "Flight Program", "study.characteristics.mission", "mission.name", "mission", "study.factor value.mission");
        String organism = field(row, "organism", "study.characteristics.organism");
        String description = field(row, "Study Description", "Study Protocol Description", "study.description", "investigation.description", "description");
        String publicationTitle = field(row, "Study Publication Title");
        String publicationAuthors = field(row, "Study Publication Author List");
        JsonNode publications = row.get("investigation.publications");
        String publicationReferences = publications == null || publications.isNull() ? null : publications.isValueNode() ? publications.asText() : publications.toString();
        publicationReferences = Stream.of(publicationTitle, publicationAuthors, publicationReferences).filter(value -> value != null && !value.isBlank()).distinct().collect(java.util.stream.Collectors.joining(" · "));
        String numericAccession = accession.replaceFirst("(?i)^(OSD|GLDS)-?", "");
        String apiUrl = "https://osdr.nasa.gov/osdr/data/osd/meta/" + numericAccession;
        NasaResearchStudy study = existing == null ? NasaResearchStudy.builder().accession(accession).build() : existing;
        study.setTitle(truncate(title, 1000)); study.setMission(truncate(mission, 500)); study.setOrganism(truncate(organism, 500));
        study.setCategory(category); study.setDescription(truncate(description, 8000)); study.setPublicationReferences(truncate(publicationReferences, 4000)); study.setDatasetUrl(apiUrl); study.setSourceUrl(apiUrl);
        study.setRawMetadata(truncate(flat, 60000)); study.setRetrievedAt(Instant.now()); studyRepository.save(study);
        return existing == null;
    }

    private String categorize(String text) {
        String s = text.toLowerCase(Locale.ROOT);
        if (contains(s, "bone", "oste", "skeletal")) return "BONE_DENSITY";
        if (contains(s, "cardiovascular", "cardiac", "heart", "vascular")) return "CARDIOVASCULAR";
        if (contains(s, "muscle", "muscular")) return "MUSCLE";
        if (contains(s, "sleep", "circadian", "rhythm")) return "SLEEP";
        if (contains(s, "behavior", "behaviour", "stress", "psycholog")) return "BEHAVIORAL_HEALTH";
        if (contains(s, "nutrition", "metabolism", "metabolic")) return "NUTRITION_METABOLISM";
        if (contains(s, "radiation", "radiobiology", "ionizing")) return "RADIATION";
        if (contains(s, "microgravity", "spaceflight", "weightlessness")) return "MICROGRAVITY";
        return "OTHER_SPACE_BIOLOGY";
    }
    private boolean contains(String value, String... terms) { return Stream.of(terms).anyMatch(value::contains); }
    private String normalizeAccession(String s) { return s.toUpperCase(Locale.ROOT).replaceAll("(?i)(OSD|GLDS)(\\d)", "$1-$2"); }
    private String field(JsonNode node, String... names) { for (String name : names) { JsonNode v = node.get(name); if (v != null && v.isValueNode() && !v.asText().isBlank() && !"NaN".equalsIgnoreCase(v.asText())) return v.asText(); } return null; }
    private Instant parseInstant(String value) { if (value == null) return null; try { return OffsetDateTime.parse(value).toInstant(); } catch (Exception ignored) { try { return java.time.LocalDateTime.parse(value).toInstant(ZoneOffset.UTC); } catch (Exception ignoredAgain) { return null; } } }
    private String truncate(String v, int max) { return v == null ? null : v.substring(0, Math.min(v.length(), max)); }
    private String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private String safeError(Exception e) {
        if (e instanceof RestClientResponseException response) return "NASA service returned HTTP " + response.getStatusCode().value() + ".";
        if (e instanceof IllegalStateException && e.getMessage() != null && e.getMessage().startsWith("NASA ")) return e.getMessage();
        return "NASA synchronization failed (" + e.getClass().getSimpleName() + ").";
    }
    private NasaSyncStatusResponse recordFailure(String source, String error) {
        Instant now = Instant.now(); NasaSyncState old = stateRepository.findById(source).orElse(NasaSyncState.builder().source(source).recordsImported(0).build());
        old.setStatus("ERROR"); old.setLastAttemptAt(now); old.setErrorSummary(error); stateRepository.save(old); return statusResponse(old);
    }
    private NasaSyncStatusResponse recordSuccess(String source, Instant attempt, int imported) {
        NasaSyncState old = stateRepository.findById(source).orElse(NasaSyncState.builder().source(source).build());
        old.setStatus("OK"); old.setLastAttemptAt(attempt); old.setLastSuccessAt(Instant.now()); old.setRecordsImported(imported); old.setErrorSummary(null); stateRepository.save(old); return statusResponse(old);
    }
    private NasaSyncStatusResponse statusResponse(NasaSyncState s) { return new NasaSyncStatusResponse(s.getSource(), s.getStatus(), s.getLastAttemptAt(), s.getLastSuccessAt(), s.getRecordsImported(), s.getErrorSummary()); }
    private NasaDonkiEventResponse eventResponse(NasaDonkiEvent e) { return new NasaDonkiEventResponse(e.getId(), e.getEventType(), e.getExternalId(), e.getTitle(), e.getEventDate(), e.getPeakTime(), e.getEndTime(), e.getClassification(), e.getLocation(), e.getDescription(), e.getAssociatedEvents(), e.getSourceUrl(), "NASA DONKI", e.getRetrievedAt()); }
    private NasaResearchStudyResponse studyResponse(NasaResearchStudy s) { return new NasaResearchStudyResponse(s.getId(), s.getAccession(), s.getTitle(), s.getMission(), s.getOrganism(), s.getCategory(), s.getDescription(), s.getPublicationReferences(), s.getDatasetUrl(), s.getSourceUrl(), "NASA OSDR", s.getRetrievedAt()); }
}

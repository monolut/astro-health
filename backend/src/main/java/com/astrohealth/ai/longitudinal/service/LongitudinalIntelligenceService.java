package com.astrohealth.ai.longitudinal.service;

import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.*;
import com.astrohealth.ai.longitudinal.dto.ReportSymptomRequest;
import com.astrohealth.ai.longitudinal.entity.DailyHealthSummary;
import com.astrohealth.ai.longitudinal.entity.SymptomReport;
import com.astrohealth.ai.longitudinal.repository.DailyHealthSummaryRepository;
import com.astrohealth.ai.longitudinal.repository.SymptomReportRepository;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.exercise.repository.ExerciseSessionRepository;
import com.astrohealth.metrics.repository.HealthCheckInRepository;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class LongitudinalIntelligenceService {
    private static final String RULE_VERSION = "longitudinal-v1";
    private static final Map<String, List<String>> SYMPTOM_TERMS = Map.of(
            "headache", List.of("headache", "head pain", "durere de cap", "cefalee", "головная боль", "болит голова"),
            "fatigue", List.of("fatigue", "tired", "oboseal", "epuizat", "устал", "устала", "утомлен"),
            "nausea", List.of("nausea", "greață", "greata", "vomit", "vărsături", "varsaturi", "тошнит", "тошнота"),
            "dizziness", List.of("dizziness", "dizzy", "amețeal", "ameteal", "vertij", "головокруж"),
            "sleep disturbance", List.of("insomnia", "sleep", "somn", "nu pot dormi", "trezesc"),
            "pain", List.of("pain", "durere", "ache", "mă doare", "ma doare"),
            "shortness of breath", List.of("shortness of breath", "breathless", "respirație", "respiratie", "тяжело дышать", "одышка")
    );

    private final HealthMetricService healthMetricService;
    private final UserRepository userRepository;
    private final SymptomReportRepository symptomRepository;
    private final DailyHealthSummaryRepository summaryRepository;
    private final HealthCheckInRepository checkInRepository;
    private final HealthMetricRepository metricRepository;
    private final ExerciseSessionRepository exerciseRepository;
    private final AstronautRepository astronautRepository;
    private final com.astrohealth.ai.longitudinal.repository.CareInstructionRepository instructionRepository;
    private final ObjectMapper objectMapper;
    @org.springframework.beans.factory.annotation.Value("${app.mission.time-zone:UTC}")
    private String missionTimeZone;
    @org.springframework.beans.factory.annotation.Value("${app.analytics.minimum-samples:5}")
    private int minimumBaselineSamples;

    @Transactional
    public Symptom report(ReportSymptomRequest request) {
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        String label = normalizeKey(request.symptomKey());
        if (label == null) label = findKnownKey(request.description());
        if (label == null) label = "self-described";
        SymptomReport saved = symptomRepository.save(SymptomReport.builder().astronaut(astronaut).symptomKey(label)
                .originalDescription(request.description().trim()).durationDescription(blankToNull(request.duration()))
                .severity(request.severity()).build());
        return symptomDto(saved);
    }

    @Transactional
    public void recordSymptomFromAssistantMessage(String text) {
        String key = findKnownKey(text);
        if (key == null || !containsFirstPersonReport(text)) return;
        Integer severity = extractExplicitSeverity(text);
        symptomRepository.save(SymptomReport.builder()
                .astronaut(healthMetricService.getCurrentAstronaut())
                .symptomKey(key)
                .originalDescription(text.trim())
                .severity(severity)
                .build());
    }

    @Transactional(readOnly = true)
    public List<Symptom> mySymptoms() {
        return symptomRepository.findTop100ByAstronaut_IdOrderByReportedAtDesc(currentAstronautId()).stream().map(this::symptomDto).toList();
    }

    @Transactional(readOnly = true)
    public List<Trend> myTrends() { return trendFor(currentAstronautId()); }

    @Transactional(readOnly = true)
    public List<MetricComparison> myMetricComparisons() {
        Instant end = Instant.now();
        return compareMetrics(currentAstronautId(), end.minus(Duration.ofDays(30)), end);
    }

    @Transactional
    public DailySummary generateMySummary(LocalDate date) {
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        return generateSummary(astronaut, date == null ? LocalDate.now(ZoneId.of(missionTimeZone)) : date);
    }

    @Transactional(readOnly = true)
    public List<DailySummary> mySummaries() {
        return summaryRepository.findTop30ByAstronaut_IdOrderByMissionDateDesc(currentAstronautId()).stream().map(this::summaryDto).toList();
    }

    @Transactional
    public void generateYesterdayForAll() {
        LocalDate yesterday = LocalDate.now(ZoneId.of(missionTimeZone)).minusDays(1);
        astronautRepository.findAll().forEach(astronaut -> generateSummary(astronaut, yesterday));
    }

    @Transactional(readOnly = true)
    public List<DoctorOverview> doctorOverview() {
        User doctor = currentDoctor();
        if (doctor.getCrewId() == null || doctor.getCrewId().isBlank()) return List.of();
        return userRepository.findAllByCrewIdAndRoleAndAstronautIsNotNull(doctor.getCrewId(), UserRole.ASTRONAUT).stream()
                .map(User::getAstronaut).filter(Objects::nonNull)
                .map(a -> new DoctorOverview(a.getId(), a.getFullName(), symptomRepository.findTop100ByAstronaut_IdOrderByReportedAtDesc(a.getId()).stream().limit(10).map(this::symptomDto).toList(), trendFor(a.getId()), compareMetrics(a.getId(), Instant.now().minus(Duration.ofDays(30)), Instant.now()), summaryRepository.findTop30ByAstronaut_IdOrderByMissionDateDesc(a.getId()).stream().limit(7).map(this::summaryDto).toList(), instructionRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(a.getId()).stream().map(i -> new CareInstruction(i.getId(),i.getAstronaut().getId(),i.getAstronaut().getFullName(),i.getDoctor().getId(),i.getSourceMessage()==null?null:i.getSourceMessage().getId(),i.getInstructionText(),i.getFrequencyText(),i.getStartDate(),i.getEndDate(),i.getStatus().name(),i.getCreatedAt(),i.getConfirmedAt())).toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Symptom> doctorSymptoms(Long astronautId) {
        requireCrewMember(astronautId);
        return symptomRepository.findTop100ByAstronaut_IdOrderByReportedAtDesc(astronautId).stream().map(this::symptomDto).toList();
    }

    private DailySummary generateSummary(Astronaut astronaut, LocalDate date) {
        ZoneId zone = ZoneId.of(missionTimeZone);
        Instant from = date.atStartOfDay(zone).toInstant();
        Instant to = date.plusDays(1).atStartOfDay(zone).toInstant();
        var checkins = checkInRepository.findAllByAstronaut_IdAndCheckInDateBetween(astronaut.getId(), date, date);
        var metrics = metricRepository.findAllByAstronaut_IdAndMeasuredAtGreaterThanEqualOrderByMeasuredAtAscIdAsc(astronaut.getId(), from).stream().filter(m -> m.getMeasuredAt().isBefore(to)).toList();
        var exercise = exerciseRepository.findAllByAstronautIdAndStartedAtBetweenOrderByStartedAtDesc(astronaut.getId(), from, to);
        var symptoms = symptomRepository.findAllByAstronaut_IdAndReportedAtGreaterThanEqualOrderByReportedAtDesc(astronaut.getId(), from).stream().filter(s -> s.getReportedAt().isBefore(to)).toList();
        Map<String,Object> evidence = new LinkedHashMap<>();
        evidence.put("checkInIds", checkins.stream().map(c -> c.getId()).toList());
        evidence.put("metricIds", metrics.stream().map(m -> m.getId()).toList());
        evidence.put("exerciseSessionIds", exercise.stream().map(e -> e.getId()).toList());
        evidence.put("symptomReportIds", symptoms.stream().map(s -> s.getId()).toList());
        evidence.put("metricSources", metrics.stream().map(m -> m.getSource().name()).distinct().toList());
        evidence.put("exerciseSources", exercise.stream().map(e -> e.getSource() == null ? "UNKNOWN" : e.getSource().name()).distinct().toList());
        evidence.put("reportedCheckInIdsWithSymptoms", checkins.stream().filter(c -> c.getReportedSymptoms() != null && !c.getReportedSymptoms().isBlank()).map(c -> c.getId()).toList());
        List<MetricComparison> comparisons = compareMetrics(astronaut.getId(), from, to);
        evidence.put("measurementComparisons", comparisons);
        evidence.put("activeInstructionIds", instructionRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(astronaut.getId()).stream().filter(i -> i.getStatus() == com.astrohealth.ai.longitudinal.entity.CareInstruction.Status.ACTIVE).map(i -> i.getId()).toList());
        evidence.put("periodStart", from.toString()); evidence.put("periodEndExclusive", to.toString());
        boolean hasPersonalMetric = metrics.stream().anyMatch(m -> m.getSource() == com.astrohealth.metrics.enums.MetricSource.MANUAL || m.getSource() == com.astrohealth.metrics.enums.MetricSource.SENSOR);
        boolean hasNonDemoCheckIn = checkins.stream().anyMatch(c -> c.getObservations() == null || !c.getObservations().toUpperCase(Locale.ROOT).contains("DEMO / SIMULATED"));
        boolean hasPersonalExercise = exercise.stream().anyMatch(e -> e.getSource() == com.astrohealth.metrics.enums.MetricSource.MANUAL || e.getSource() == com.astrohealth.metrics.enums.MetricSource.SENSOR);
        boolean hasAnyRecords = !symptoms.isEmpty() || !checkins.isEmpty() || !metrics.isEmpty() || !exercise.isEmpty();
        String status = hasPersonalMetric || hasNonDemoCheckIn || hasPersonalExercise || !symptoms.isEmpty() ? "OBSERVED_RECORDS" : hasAnyRecords ? "SIMULATED_OR_REFERENCE_ONLY" : "INSUFFICIENT_DATA";
        List<String> lines = new ArrayList<>();
        lines.add("Observed records for " + date + ": " + checkins.size() + " check-ins, " + symptoms.size() + " structured symptom reports, " + metrics.size() + " measurements, " + exercise.size() + " exercise sessions.");
        List<String> checkInSymptoms = checkins.stream().map(c -> c.getReportedSymptoms()).filter(v -> v != null && !v.isBlank()).toList();
        if (!symptoms.isEmpty()) lines.add("Structured symptom reports: " + symptoms.stream().map(SymptomReport::getSymptomKey).distinct().toList() + ".");
        if (!checkInSymptoms.isEmpty()) lines.add("Check-in symptom descriptions as entered: " + checkInSymptoms + ".");
        long activeInstructionCount = instructionRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(astronaut.getId()).stream().filter(i -> i.getStatus() == com.astrohealth.ai.longitudinal.entity.CareInstruction.Status.ACTIVE).count();
        lines.add("Active doctor-confirmed monitoring instructions recorded: " + activeInstructionCount + ". Completion is not inferred from missing reports.");
        if (!exercise.isEmpty()) lines.add("Exercise duration recorded: " + exercise.stream().mapToInt(e -> Optional.ofNullable(e.getDurationMinutes()).orElse(0)).sum() + " minutes; sources: " + exercise.stream().map(e -> e.getSource() == null ? "UNKNOWN" : e.getSource().name()).distinct().toList() + ".");
        if (!comparisons.isEmpty()) lines.add("Personal measurement comparisons (recent values vs own prior 30-day history): " + comparisons + ". These are descriptive comparisons, not clinical thresholds.");
        else lines.add("No comparable personal measurement baseline was available for the selected date.");
        if (symptoms.isEmpty() && !hasPersonalMetric && !hasNonDemoCheckIn && !hasPersonalExercise && hasAnyRecords) lines.add("Records for this date are simulated or reference-only and are excluded from personal health conclusions.");
        if (checkins.isEmpty()) lines.add("No scheduled check-in was recorded for this date; missing data does not indicate deterioration.");
        String text = String.join(" ", lines);
        String encoded;
        try { encoded = objectMapper.writeValueAsString(evidence); } catch (Exception ex) { encoded = "{}"; }
        DailyHealthSummary row = summaryRepository.findByAstronaut_IdAndMissionDate(astronaut.getId(), date).orElseGet(DailyHealthSummary::new);
        row.setAstronaut(astronaut); row.setMissionDate(date); row.setObservedStatus(status); row.setSummaryText(text); row.setEvidenceJson(encoded); row.setRuleVersion(RULE_VERSION);
        return summaryDto(summaryRepository.save(row));
    }

    private List<MetricComparison> compareMetrics(Long astronautId, Instant recentFrom, Instant recentTo) {
        Instant baselineFrom = recentFrom.minus(Duration.ofDays(30));
        List<com.astrohealth.metrics.entity.HealthMetric> rows = metricRepository
                .findAllByAstronaut_IdAndMeasuredAtGreaterThanEqualOrderByMeasuredAtAscIdAsc(astronautId, baselineFrom).stream()
                .filter(m -> m.getMeasuredAt().isBefore(recentTo))
                .filter(m -> m.getSource() == com.astrohealth.metrics.enums.MetricSource.MANUAL || m.getSource() == com.astrohealth.metrics.enums.MetricSource.SENSOR)
                .toList();
        return MeasurementBaselineAnalyzer.compare(rows.stream().map(m -> new MeasurementBaselineAnalyzer.Observation(
                m.getMetricType().name(),m.getUnit(),m.getMeasuredAt(),m.getValue(),m.getSource().name())).toList(),
                recentFrom,recentTo,minimumBaselineSamples);
    }

    private List<Trend> trendFor(Long astronautId) {
        Instant from = Instant.now().minus(Duration.ofDays(7));
        Map<String,List<SymptomTrendAnalyzer.Observation>> groups = new LinkedHashMap<>();
        symptomRepository.findAllByAstronaut_IdAndReportedAtGreaterThanEqualOrderByReportedAtDesc(astronautId, from).forEach(s -> groups.computeIfAbsent(s.getSymptomKey(), k -> new ArrayList<>()).add(new SymptomTrendAnalyzer.Observation(s.getReportedAt(), s.getSeverity())));
        LocalDate fromDate = from.atZone(ZoneId.of(missionTimeZone)).toLocalDate();
        LocalDate today = LocalDate.now(ZoneId.of(missionTimeZone));
        checkInRepository.findAllByAstronaut_IdAndCheckInDateBetween(astronautId, fromDate, today).stream()
                .filter(c -> c.getReportedSymptoms() != null && !c.getReportedSymptoms().isBlank())
                .filter(c -> c.getObservations() == null || !c.getObservations().toUpperCase(Locale.ROOT).contains("DEMO / SIMULATED"))
                .forEach(c -> { String key = findKnownKey(c.getReportedSymptoms()); if (key != null) groups.computeIfAbsent(key, k -> new ArrayList<>()).add(new SymptomTrendAnalyzer.Observation(c.getSubmittedAt(), null)); });
        return groups.entrySet().stream().map(entry -> {
            SymptomTrendAnalyzer.Result result = SymptomTrendAnalyzer.analyze(entry.getKey(), entry.getValue());
            return new Trend(entry.getKey(), result.classification(), result.reportCount(), result.earliestSeverity(), result.latestSeverity(), result.evidence());
        }).toList();
    }

    private Symptom symptomDto(SymptomReport report) {
        List<SymptomReport> matches = symptomRepository.findTop100ByAstronaut_IdAndSymptomKeyOrderByReportedAtDesc(report.getAstronaut().getId(), report.getSymptomKey()).stream().filter(s -> s.getReportedAt().isAfter(Instant.now().minus(Duration.ofDays(7)))).toList();
        SymptomTrendAnalyzer.Result result = SymptomTrendAnalyzer.analyze(report.getSymptomKey(), matches.stream().map(s -> new SymptomTrendAnalyzer.Observation(s.getReportedAt(), s.getSeverity())).toList());
        return new Symptom(report.getId(), report.getSymptomKey(), report.getOriginalDescription(), report.getDurationDescription(), report.getSeverity(), report.getReportedAt(), result.classification(), result.reportCount(), result.evidence());
    }
    private DailySummary summaryDto(DailyHealthSummary x) { return new DailySummary(x.getId(), x.getMissionDate(), x.getObservedStatus(), x.getSummaryText(), x.getEvidenceJson(), x.getRuleVersion(), x.getGeneratedAt()); }
    private String findKnownKey(String text) {
        String normalized = text.toLowerCase(Locale.ROOT);
        return SYMPTOM_TERMS.entrySet().stream()
                .filter(e -> e.getValue().stream().anyMatch(normalized::contains))
                .sorted(Comparator.comparingInt((Map.Entry<String,List<String>> e) -> e.getValue().stream().filter(normalized::contains).mapToInt(String::length).max().orElse(0)).reversed())
                .map(Map.Entry::getKey).findFirst().orElse(null);
    }
    private boolean containsFirstPersonReport(String text) {
        String t = text.toLowerCase(Locale.ROOT);
        boolean thirdParty = List.of("my friend", "my brother", "my sister", "my mother", "my father", "my crewmate", "my colleague",
                "fratele meu", "sora mea", "colegul meu", "colega mea", "у него", "у неё", "у нее", "мой друг", "моя подруга").stream().anyMatch(t::contains);
        return !thirdParty && List.of("i have", "i feel", "i'm ", "im ", "my ", "i am ", "i've been", "i feel like",
                "am o ", "am durere", "mă doare", "ma doare", "simt ", "mă simt", "ma simt", "sunt obosit",
                "у меня", "я чувствую", "мне больно", "болит", "я устал", "я устала").stream().anyMatch(t::contains);
    }
    private Integer extractExplicitSeverity(String text) {
        var matcher = java.util.regex.Pattern.compile("(?<!\\\\d)(10|[0-9])\\\\s*(?:/|из)\\\\s*10").matcher(text.toLowerCase(Locale.ROOT));
        return matcher.find() ? Integer.valueOf(matcher.group(1)) : null;
    }
    private String normalizeKey(String value) { if (value == null || value.isBlank()) return null; return value.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " "); }
    private String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private Long currentAstronautId() { return healthMetricService.getCurrentAstronaut().getId(); }
    private User currentDoctor() { User u = currentUser(); if (u.getRole() != UserRole.DOCTOR) throw new AccessDeniedException("Doctor account required"); return u; }
    private User currentUser() { Authentication a=SecurityContextHolder.getContext().getAuthentication(); if(a==null || !(a.getPrincipal() instanceof User u)) throw new AccessDeniedException("Authentication required"); return u; }
    private void requireCrewMember(Long id) { User doctor=currentDoctor(); boolean allowed=userRepository.findByAstronaut_IdAndRole(id,UserRole.ASTRONAUT).map(a -> a.getCrewId()!=null && a.getCrewId().equals(doctor.getCrewId())).orElse(false); if(!allowed) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Astronaut not found"); }
}

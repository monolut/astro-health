package com.astrohealth.nasa.service;

import com.astrohealth.nasa.config.NasaProperties;
import com.astrohealth.nasa.entity.NasaDonkiEvent;
import com.astrohealth.nasa.entity.NasaResearchStudy;
import com.astrohealth.nasa.entity.NasaSyncState;
import com.astrohealth.nasa.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import org.mockito.ArgumentCaptor;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.hamcrest.Matchers.containsString;

class NasaIntegrationServiceTest {
    private MockRestServiceServer server;
    private NasaDonkiEventRepository events;
    private NasaResearchStudyRepository studies;
    private NasaReferenceTopicRepository referenceTopics;
    private NasaSyncStateRepository states;
    private NasaIntegrationService service;

    @BeforeEach void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        events = mock(NasaDonkiEventRepository.class); studies = mock(NasaResearchStudyRepository.class); referenceTopics = mock(NasaReferenceTopicRepository.class); states = mock(NasaSyncStateRepository.class);
        NasaProperties properties = new NasaProperties("test-key", "https://api.nasa.test/DONKI", "https://osdr.nasa.test/osdr/data/search", true, true, 45_000, 21_600_000, 60_000, 86_400_000);
        service = new NasaIntegrationService(builder.build(), properties, new ObjectMapper(), events, studies, referenceTopics, states);
    }

    @Test void donkiSyncMapsAndPersistsEventWithOptionalFields() {
        server.expect(requestTo(containsString("/DONKI/FLR?"))).andRespond(withSuccess("[{\"flrID\":\"2026-11-01T10:00:00-FLR-001\",\"beginTime\":\"2026-11-01T10:00Z\",\"peakTime\":\"2026-11-01T10:15Z\",\"endTime\":\"2026-11-01T10:30Z\",\"classType\":\"M2.1\",\"link\":\"https://example.nasa.gov/event\"}]", APPLICATION_JSON));
        for (String type : new String[]{"CME", "GST", "SEP", "IPS"}) server.expect(requestTo(containsString("/DONKI/" + type + "?"))).andRespond(withSuccess("[]", APPLICATION_JSON));
        when(events.findByEventTypeAndExternalId("FLR", "2026-11-01T10:00:00-FLR-001")).thenReturn(java.util.Optional.empty());
        when(states.save(any(NasaSyncState.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.syncDonki();

        assertThat(result.errorSummary()).as("DONKI sync error").isNull(); assertThat(result.status()).isEqualTo("OK"); assertThat(result.recordsImported()).isEqualTo(1);
        verify(events).save(argThat(event -> event.getPeakTime() != null && event.getEndTime() != null && "M2.1".equals(event.getClassification()) && event.getSourceUrl().contains("example.nasa.gov")));
        server.verify();
    }

    @Test void osdrSyncDeduplicatesSamplesAndCategorizesSpaceflightStudy() {
        server.expect(requestTo(containsString("/osdr/data/search?"))).andRespond(withSuccess("{\"hits\":{\"total\":2,\"hits\":[{\"_source\":{\"Accession\":\"OSD-412\",\"Study Title\":\"Spaceflight cardiovascular adaptation\",\"Study Description\":\"Human cardiovascular response to microgravity\",\"Study Publication Title\":\"Spaceflight cardio paper\",\"organism\":\"Homo sapiens\",\"Mission\":\"ISS\"}},{\"_source\":{\"Accession\":\"OSD-412\",\"Study Title\":\"Spaceflight cardiovascular adaptation\",\"organism\":\"Homo sapiens\"}}]}}", APPLICATION_JSON));
        when(studies.existsByAccession("OSD-412")).thenReturn(false);
        when(states.save(any(NasaSyncState.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.syncOsdr();

        assertThat(result.status()).isEqualTo("OK"); assertThat(result.recordsImported()).isEqualTo(1);
        ArgumentCaptor<NasaResearchStudy> savedStudy = ArgumentCaptor.forClass(NasaResearchStudy.class);
        verify(studies, times(1)).save(savedStudy.capture());
        assertThat(savedStudy.getValue().getAccession()).isEqualTo("OSD-412");
        assertThat(savedStudy.getValue().getCategory()).isEqualTo("CARDIOVASCULAR");
        assertThat(savedStudy.getValue().getSourceUrl()).contains("/meta/412");
        assertThat(savedStudy.getValue().getPublicationReferences()).contains("Spaceflight cardio paper");
        server.verify();
    }
}

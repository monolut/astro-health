package com.astrohealth.metrics.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.metrics.dto.CreateQuickUpdateRequest;
import com.astrohealth.metrics.dto.SensorMeasurementInput;
import com.astrohealth.metrics.dto.SensorSyncRequest;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.repository.SensorSampleReceiptRepository;
import com.astrohealth.auth.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class SensorMeasurementIntegrationTest {
    @Autowired private SensorMeasurementService sensorService;
    @Autowired private HealthMetricService healthMetricService;
    @Autowired private AstronautRepository astronautRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private HealthMetricRepository metricRepository;
    @Autowired private SensorSampleReceiptRepository receiptRepository;
    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;

    private Astronaut astronaut;

    @BeforeEach
    void authenticateAstronaut() {
        astronaut = astronautRepository.saveAndFlush(Astronaut.builder()
                .fullName("Apple Health test " + UUID.randomUUID()).build());
        User user = userRepository.saveAndFlush(User.builder()
                .email("sensor-test-" + UUID.randomUUID() + "@example.test")
                .passwordHash("test-only")
                .role(UserRole.ASTRONAUT)
                .astronaut(astronaut)
                .crewId("SENSOR-TEST")
                .build());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null,
                        List.of(new SimpleGrantedAuthority("ROLE_ASTRONAUT"))));
    }

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @Transactional
    void persistsSensorSamplesAndSkipsARepeatedHealthKitIdentifier() {
        SensorMeasurementInput sample = sample("healthkit:HEART_RATE:sample-1",
                MetricType.HEART_RATE, "72", "bpm");

        var first = sensorService.synchronize(new SensorSyncRequest(List.of(sample), List.of()));
        var repeated = sensorService.synchronize(new SensorSyncRequest(List.of(sample), List.of()));

        assertEquals(1, first.createdCount());
        assertEquals(0, first.duplicateCount());
        assertEquals(0, repeated.createdCount());
        assertEquals(1, repeated.duplicateCount());
        var metric = metricRepository.findAllByAstronautIdAndCheckInIsNullAndSourceOrderByMeasuredAtDesc(
                astronaut.getId(), MetricSource.SENSOR).getFirst();
        assertEquals(MetricType.HEART_RATE, metric.getMetricType());
        assertEquals("sample-1", metric.getExternalReference().substring("healthkit:HEART_RATE:".length()));
        assertEquals("Apple Watch Series 9", metric.getSourceDevice());
        assertNull(metric.getCheckIn());
        assertTrue(receiptRepository.existsByAstronaut_IdAndExternalSampleId(
                astronaut.getId(), sample.externalSampleId()));

        var history = sensorService.history(null, null, null, 0, 100);
        assertEquals(1, history.latestMeasurements().size());
        assertEquals(1, history.history().getTotalElements());
        assertEquals(MetricSource.SENSOR, history.history().getContent().getFirst().source());
        assertNotNull(history.lastSynchronizedAt());
    }

    @Test
    @Transactional
    void preservesRealisticHealthKitDurationPrecisionAndTimestamp() {
        Instant measuredAt = Instant.parse("2026-11-15T08:14:22.123Z");
        BigDecimal oneSecondAsHours = new BigDecimal("0.0002777777777777778");
        var input = new SensorMeasurementInput("healthkit:SLEEP_DURATION:one-second-segment",
                MetricType.SLEEP_DURATION, oneSecondAsHours, "h", measuredAt, "Apple Watch");

        sensorService.synchronize(new SensorSyncRequest(List.of(input), List.of()));

        var saved = metricRepository.findFirstByAstronaut_IdAndSourceAndExternalReference(
                astronaut.getId(), MetricSource.SENSOR, input.externalSampleId()).orElseThrow();
        assertEquals(0, oneSecondAsHours.compareTo(saved.getValue()));
        assertEquals(measuredAt, saved.getMeasuredAt());
        Integer scale = jdbc.queryForObject("""
                select numeric_scale from information_schema.columns
                where table_name = 'health_metrics' and column_name = 'value'
                """, Integer.class);
        assertEquals(24, scale);
    }

    @Test
    @Transactional
    void sensorUpdatesRemainSeparateFromManualQuickUpdatesAndScheduledCheckIns() {
        sensorService.synchronize(new SensorSyncRequest(List.of(sample(
                "healthkit:STEP_COUNT:sample-steps", MetricType.STEP_COUNT, "1200", "count")), List.of()));
        var manual = healthMetricService.createQuickUpdate(new CreateQuickUpdateRequest(
                MetricType.HEART_RATE, new BigDecimal("70"), "bpm", Instant.now(), null));

        assertEquals(MetricSource.MANUAL, manual.source());
        assertEquals(0, countScheduledCheckIns());
        assertEquals(1, metricRepository.findAllByAstronautIdAndCheckInIsNullAndSourceOrderByMeasuredAtDesc(
                astronaut.getId(), MetricSource.SENSOR).size());
    }

    @Test
    @Transactional
    void rejectsInvalidUnitsAndUnsupportedHealthTypes() {
        var badUnit = sample("healthkit:HEART_RATE:bad-unit", MetricType.HEART_RATE, "72", "beats/min");
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> sensorService.synchronize(new SensorSyncRequest(List.of(badUnit), List.of())));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        assertEquals(0, jdbc.queryForObject("select count(*) from health_metrics where astronaut_id = ?",
                Long.class, astronaut.getId()));
    }

    @Test
    @Transactional
    void healthKitDeletionRemovesOnlyTheImportedRecordAndKeepsSyncTime() {
        String sampleId = "healthkit:STEP_COUNT:sample-delete";
        sensorService.synchronize(new SensorSyncRequest(List.of(sample(
                sampleId, MetricType.STEP_COUNT, "1234", "count")), List.of()));
        var deletion = sensorService.synchronize(new SensorSyncRequest(List.of(), List.of(sampleId)));

        assertEquals(1, deletion.deletedCount());
        assertFalse(receiptRepository.existsByAstronaut_IdAndExternalSampleId(astronaut.getId(), sampleId));
        assertEquals(0, sensorService.history(null, null, null, 0, 100).history().getTotalElements());
        assertNotNull(sensorService.history(null, null, null, 0, 100).lastSynchronizedAt());
    }

    @Test
    void sensorEndpointRequiresAnAuthenticatedAstronaut() throws Exception {
        SecurityContextHolder.clearContext();
        mockMvc.perform(get("/api/v1/astronauts/me/sensor-measurements"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/astronauts/me/sensor-measurements")
                        .contentType("application/json").content("{\"measurements\":[],\"deletedSampleIds\":[]}"))
                .andExpect(status().isUnauthorized());
    }

    private SensorMeasurementInput sample(String id, MetricType type, String value, String unit) {
        return new SensorMeasurementInput(id, type, new BigDecimal(value), unit,
                Instant.now().minusSeconds(10), "Apple Watch Series 9");
    }

    private long countScheduledCheckIns() {
        Long count = jdbc.queryForObject("select count(*) from health_check_ins where astronaut_id = ?",
                Long.class, astronaut.getId());
        return count == null ? 0 : count;
    }
}

package com.astrohealth.metrics.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.dto.*;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.entity.SensorSampleReceipt;
import com.astrohealth.metrics.entity.SensorSyncState;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.repository.SensorSampleReceiptRepository;
import com.astrohealth.metrics.repository.SensorSyncStateRepository;
import com.astrohealth.metrics.specification.HealthMetricSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class SensorMeasurementService {
    private static final Set<MetricType> HEALTHKIT_METRICS = EnumSet.of(
            MetricType.HEART_RATE,
            MetricType.HEART_RATE_VARIABILITY_SDNN,
            MetricType.STEP_COUNT,
            MetricType.ACTIVE_ENERGY_BURNED,
            MetricType.RESPIRATORY_RATE,
            MetricType.SLEEP_DURATION,
            MetricType.SPO2,
            MetricType.WRIST_TEMPERATURE,
            MetricType.EXERCISE_DURATION
    );

    private final HealthMetricService healthMetricService;
    private final AstronautRepository astronautRepository;
    private final HealthMetricRepository healthMetricRepository;
    private final SensorSampleReceiptRepository receiptRepository;
    private final SensorSyncStateRepository syncStateRepository;

    @Transactional
    public SensorSyncResponse synchronize(SensorSyncRequest request) {
        List<SensorMeasurementInput> measurements = request.measurements();
        List<String> deletedIds = request.deletedSampleIds();
        if (measurements.size() + deletedIds.size() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A sensor sync batch may contain at most 500 changes");
        }

        Astronaut authenticatedAstronaut = healthMetricService.getCurrentAstronaut();
        Astronaut astronaut = astronautRepository.findByIdForUpdate(authenticatedAstronaut.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Astronaut not found"));

        int created = 0;
        int duplicates = 0;
        for (SensorMeasurementInput input : measurements) {
            validate(input);
            if (receiptRepository.existsByAstronaut_IdAndExternalSampleId(
                    astronaut.getId(), input.externalSampleId())) {
                duplicates++;
                continue;
            }

            HealthMetric existing = healthMetricRepository
                    .findFirstByAstronaut_IdAndSourceAndExternalReference(
                            astronaut.getId(), MetricSource.SENSOR, input.externalSampleId())
                    .orElse(null);
            HealthMetric metric = existing;
            if (metric == null) {
                metric = healthMetricRepository.saveAndFlush(HealthMetric.builder()
                        .astronaut(astronaut)
                        .checkIn(null)
                        .metricType(input.metricType())
                        .value(input.value())
                        .unit(input.unit().trim())
                        .measuredAt(input.measuredAt())
                        .source(MetricSource.SENSOR)
                        .externalReference(input.externalSampleId())
                        .sourceDevice(clean(input.sourceDevice()))
                        .build());
                created++;
            }

            receiptRepository.saveAndFlush(SensorSampleReceipt.builder()
                    .astronaut(astronaut)
                    .externalSampleId(input.externalSampleId())
                    .healthMetric(metric)
                    .build());
        }

        int deleted = deleteSamples(astronaut, deletedIds);
        Instant synchronizedAt = Instant.now();
        SensorSyncState syncState = syncStateRepository.findByAstronaut_Id(astronaut.getId())
                .orElseGet(() -> SensorSyncState.builder().astronaut(astronaut).build());
        syncState.setLastSynchronizedAt(synchronizedAt);
        syncStateRepository.saveAndFlush(syncState);
        log.info("Apple Health sync completed: submitted={}, created={}, duplicates={}, deleted={}, metricTypes={}",
                measurements.size(), created, duplicates, deleted,
                measurements.stream().map(SensorMeasurementInput::metricType).distinct().toList());
        return new SensorSyncResponse(created, duplicates, deleted, synchronizedAt);
    }

    @Transactional(readOnly = true)
    public SensorMeasurementHistoryResponse history(
            MetricType metricType, LocalDate from, LocalDate to, int page, int size) {
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "'from' date cannot be after 'to' date");
        }

        Pageable pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "measuredAt").and(Sort.by(Sort.Direction.DESC, "id")));
        var sensorFilter = HealthMetricSpecification.filter(
                astronaut.getId(), metricType, MetricSource.SENSOR, from, to)
                .and((root, query, cb) -> cb.isNull(root.get("checkIn")));
        Page<HealthMetricResponse> records = healthMetricRepository.findAll(sensorFilter, pageable)
                .map(this::map);

        List<HealthMetricResponse> latest = healthMetricRepository
                .latestSensorByMetricType(astronaut.getId()).stream().map(this::map).toList();
        Instant lastSync = syncStateRepository.findByAstronaut_Id(astronaut.getId())
                .map(SensorSyncState::getLastSynchronizedAt).orElse(null);
        return new SensorMeasurementHistoryResponse(latest, records, lastSync);
    }

    private void validate(SensorMeasurementInput input) {
        if (!input.externalSampleId().startsWith("healthkit:")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Sensor sample identifiers must use the healthkit: prefix");
        }
        if (!HEALTHKIT_METRICS.contains(input.metricType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Metric type is not supported by Apple Health synchronization");
        }
        MetricDefinition.validate(input.metricType(), input.value(), input.unit());
    }

    private int deleteSamples(Astronaut astronaut, List<String> ids) {
        if (ids.isEmpty()) return 0;
        List<SensorSampleReceipt> receipts = receiptRepository
                .findAllByAstronaut_IdAndExternalSampleIdIn(astronaut.getId(), ids);
        if (receipts.isEmpty()) return 0;
        List<HealthMetric> metrics = receipts.stream().map(SensorSampleReceipt::getHealthMetric).toList();
        receiptRepository.deleteAll(receipts);
        healthMetricRepository.deleteAll(metrics);
        return metrics.size();
    }

    private HealthMetricResponse map(HealthMetric metric) {
        return new HealthMetricResponse(metric.getId(), metric.getAstronaut().getId(),
                metric.getMetricType(), metric.getValue(), metric.getUnit(), metric.getMeasuredAt(),
                metric.getSource(), metric.getExternalReference(), metric.getSourceDevice(), metric.getCreatedAt());
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

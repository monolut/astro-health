
package com.astrohealth.metrics.service;

import com.astrohealth.alerts.service.HealthAlertEngine;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.dto.CreateHealthMetricRequest;
import com.astrohealth.metrics.dto.CreateQuickUpdateRequest;
import com.astrohealth.metrics.dto.CreateAppleWatchHeartRateRequest;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.specification.HealthMetricSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class HealthMetricService {

    private final HealthMetricRepository healthMetricRepository;
    private final AstronautRepository astronautRepository;
    private final HealthAlertEngine healthAlertEngine;

    @Transactional
    public HealthMetricResponse createQuickUpdate(
            CreateQuickUpdateRequest request
    ) {
        MetricDefinition.validate(request.metricType(), request.value(), request.unit());
        Astronaut astronaut = getCurrentAstronaut();

        HealthMetric metric = HealthMetric.builder()
                .astronaut(astronaut)
                .checkIn(null)
                .metricType(request.metricType())
                .value(request.value())
                .unit(request.unit())
                .measuredAt(request.measuredAt())
                .source(MetricSource.MANUAL)
                .externalReference(request.externalReference())
                .build();

        HealthMetric savedMetric = healthMetricRepository.save(metric);

        healthAlertEngine.analyze(savedMetric);

        return mapToResponse(savedMetric);
    }

    @Transactional
    public HealthMetricResponse createAppleWatchHeartRate(
            CreateAppleWatchHeartRateRequest request
    ) {
        MetricType type = MetricType.HEART_RATE;
        MetricDefinition.validate(type, request.beatsPerMinute(), "bpm");
        Astronaut astronaut = getCurrentAstronaut();
        String externalReference = "apple-watch:" + request.sampleId().trim();

        var existing = healthMetricRepository.findByAstronaut_IdAndSourceAndExternalReference(
                astronaut.getId(), MetricSource.SENSOR, externalReference);
        if (existing.isPresent()) {
            return mapToResponse(existing.get());
        }

        HealthMetric metric = HealthMetric.builder()
                .astronaut(astronaut)
                .checkIn(null)
                .metricType(type)
                .value(request.beatsPerMinute())
                .unit("bpm")
                .measuredAt(request.measuredAt())
                .source(MetricSource.SENSOR)
                .externalReference(externalReference)
                .build();

        // Raw wearable samples are recorded as telemetry; they do not trigger
        // a clinical alert for every sensor update.
        return mapToResponse(healthMetricRepository.save(metric));
    }

    @Transactional(readOnly = true)
    public java.util.Optional<HealthMetricResponse> getLatestAppleWatchHeartRate() {
        Astronaut astronaut = getCurrentAstronaut();
        return healthMetricRepository
                .findFirstByAstronaut_IdAndMetricTypeAndSourceAndExternalReferenceStartingWithOrderByMeasuredAtDescIdDesc(
                        astronaut.getId(), MetricType.HEART_RATE, MetricSource.SENSOR, "apple-watch:")
                .map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    public List<HealthMetricResponse> getQuickUpdates() {
        Astronaut astronaut = getCurrentAstronaut();

        return healthMetricRepository
                .findAllByAstronautIdAndCheckInIsNullAndSourceOrderByMeasuredAtDesc(
                        astronaut.getId(),
                        MetricSource.MANUAL
                )
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<HealthMetricResponse> getQuickUpdates(
            Instant from,
            Instant to
    ) {
        Astronaut astronaut = getCurrentAstronaut();

        if (from == null || to == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Both from and to parameters are required"
            );
        }

        if (from.isAfter(to)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "'from' must be before or equal to 'to'"
            );
        }

        return healthMetricRepository
                .findAllByAstronautIdAndCheckInIsNullAndSourceAndMeasuredAtBetweenOrderByMeasuredAtDesc(
                        astronaut.getId(),
                        MetricSource.MANUAL,
                        from,
                        to
                )
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public HealthMetricResponse createMetric(
            CreateHealthMetricRequest request
    ) {
        MetricDefinition.validate(request.metricType(), request.value(), request.unit());
        Astronaut astronaut = getCurrentAstronaut();

        HealthMetric metric = HealthMetric.builder()
                .astronaut(astronaut)
                .checkIn(null)
                .metricType(request.metricType())
                .value(request.value())
                .unit(request.unit())
                .measuredAt(request.measuredAt())
                .source(MetricSource.MANUAL)
                .externalReference(request.externalReference())
                .build();

        HealthMetric savedMetric = healthMetricRepository.save(metric);

        healthAlertEngine.analyze(savedMetric);

        return mapToResponse(savedMetric);
    }

    @Transactional(readOnly = true)
    public Page<HealthMetricResponse> getMyMetrics(
            MetricType metricType,
            MetricSource source,
            LocalDate from,
            LocalDate to,
            int page,
            int size
    ) {
        Astronaut astronaut = getCurrentAstronaut();

        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "'from' date cannot be after 'to' date"
            );
        }

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "measuredAt")
        );

        return healthMetricRepository.findAll(
                HealthMetricSpecification.filter(
                        astronaut.getId(),
                        metricType,
                        source,
                        from,
                        to
                ),
                pageable
        ).map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    public Astronaut getCurrentAstronaut() {
        User currentUser = getCurrentUser();

        if (currentUser.getRole() != UserRole.ASTRONAUT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only astronauts can access this resource"
            );
        }

        if (currentUser.getAstronaut() == null) {
            throw new ResourceNotFoundException("Astronaut not found");
        }

        Long astronautId = currentUser.getAstronaut().getId();

        return astronautRepository.findById(astronautId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Astronaut not found")
                );
    }

    private User getCurrentUser() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof User user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        return user;
    }

    private HealthMetricResponse mapToResponse(HealthMetric metric) {
        return new HealthMetricResponse(
                metric.getId(),
                metric.getAstronaut().getId(),
                metric.getMetricType(),
                metric.getValue(),
                metric.getUnit(),
                metric.getMeasuredAt(),
                metric.getSource(),
                metric.getExternalReference(),
                metric.getCreatedAt()
        );
    }
}

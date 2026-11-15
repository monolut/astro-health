
package com.astrohealth.metrics.service;

import com.astrohealth.alerts.service.HealthAlertEngine;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.dto.CheckInMetricRequest;
import com.astrohealth.metrics.dto.CreateHealthCheckInRequest;
import com.astrohealth.metrics.dto.HealthCheckInResponse;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.entity.HealthCheckIn;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.CheckInType;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.repository.HealthCheckInRepository;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.specification.HealthCheckInSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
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

import java.time.*;
import java.util.List;

@Service
@RequiredArgsConstructor
public class HealthCheckInService {

    private final HealthCheckInRepository healthCheckInRepository;
    private final HealthMetricRepository healthMetricRepository;
    private final AstronautRepository astronautRepository;
    private final HealthAlertEngine healthAlertEngine;

    @Value("${app.mission.time-zone:UTC}")
    private String missionTimeZone;

    @Transactional
    public HealthCheckInResponse submitCheckIn(
            CreateHealthCheckInRequest request
    ) {

        User currentUser = getCurrentUser();

        if (currentUser.getRole() != UserRole.ASTRONAUT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only astronauts can submit check-ins"
            );
        }

        if (currentUser.getAstronaut() == null) {
            throw new ResourceNotFoundException("Astronaut not found");
        }

        // Validate mission date and allowed submission window.
        validateCheckInTime(request);

        Long astronautId = currentUser.getAstronaut().getId();

        Astronaut astronaut = astronautRepository.findById(astronautId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Astronaut not found")
                );

        boolean alreadySubmitted =
                healthCheckInRepository
                        .existsByAstronautIdAndCheckInDateAndType(
                                astronautId,
                                request.date(),
                                request.type()
                        );

        if (alreadySubmitted) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already submitted a "
                            + request.type()
                            + " check-in for "
                            + request.date()
            );
        }

        HealthCheckIn checkIn = HealthCheckIn.builder()
                .astronaut(astronaut)
                .type(request.type())
                .checkInDate(request.date())
                .symptomSeverity(clean(request.symptomSeverity()))
                .reportedSymptoms(clean(request.reportedSymptoms()))
                .observations(clean(request.observations()))
                .build();

        HealthCheckIn savedCheckIn =
                healthCheckInRepository.save(checkIn);

        List<HealthMetric> metrics = request.metrics()
                .stream()
                .map(metricRequest ->
                        createMetric(savedCheckIn, astronaut, metricRequest)
                )
                .toList();

        List<HealthMetric> savedMetrics =
                healthMetricRepository.saveAll(metrics);

        // Analyze saved metrics and create alerts when necessary.
        savedMetrics.forEach(healthAlertEngine::analyze);

        return new HealthCheckInResponse(
                savedCheckIn.getId(),
                astronautId,
                savedCheckIn.getType(),
                savedCheckIn.getCheckInDate(),
                savedCheckIn.getSubmittedAt(),
                savedCheckIn.getSymptomSeverity(),
                savedCheckIn.getReportedSymptoms(),
                savedCheckIn.getObservations(),
                savedMetrics.stream()
                        .map(this::mapToResponse)
                        .toList()
        );
    }

    @Transactional(readOnly = true)
    public Page<HealthCheckInResponse> getMyCheckIns(
            CheckInType type,
            LocalDate from,
            LocalDate to,
            int page,
            int size
    ) {

        User currentUser = getCurrentUser();

        if (currentUser.getRole() != UserRole.ASTRONAUT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only astronauts can access their check-ins"
            );
        }

        if (currentUser.getAstronaut() == null) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Astronaut profile not found"
            );
        }

        validateDateRange(from, to);

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(
                        Sort.Order.desc("checkInDate"),
                        Sort.Order.asc("type")
                )
        );

        Long astronautId = currentUser.getAstronaut().getId();

        return healthCheckInRepository.findAll(
                HealthCheckInSpecification.filter(
                        astronautId,
                        type,
                        from,
                        to
                ),
                pageable
        ).map(this::mapToCheckInResponse);
    }

    @Transactional(readOnly = true)
    public List<HealthCheckInResponse> getCheckInsForDate(
            LocalDate date
    ) {

        User currentUser = getCurrentUser();

        if (currentUser.getRole() != UserRole.ASTRONAUT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only astronauts can access their personal check-ins"
            );
        }

        if (currentUser.getAstronaut() == null) {
            throw new ResourceNotFoundException("Astronaut not found");
        }

        Long astronautId = currentUser.getAstronaut().getId();

        return healthCheckInRepository
                .findAllByAstronautIdAndCheckInDateOrderByTypeAsc(
                        astronautId,
                        date
                )
                .stream()
                .map(this::mapToCheckInResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<HealthCheckInResponse> getTodayCheckIns() {

        LocalDate today = ZonedDateTime.now(getMissionZoneId())
                .toLocalDate();

        return getCheckInsForDate(today);
    }

    private void validateDateRange(LocalDate from, LocalDate to) {

        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "'from' date cannot be after 'to' date"
            );
        }
    }

    private void validateCheckInTime(
            CreateHealthCheckInRequest request
    ) {

        ZoneId missionZone = getMissionZoneId();

        ZonedDateTime missionNow = ZonedDateTime.now(missionZone);

        LocalDate currentMissionDate = missionNow.toLocalDate();
        LocalTime currentMissionTime = missionNow.toLocalTime();

        // Check-ins can only be submitted for the current mission day.
        if (!request.date().equals(currentMissionDate)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Check-in date must match the current mission date: "
                            + currentMissionDate
            );
        }

        LocalTime startTime;
        LocalTime endTime;

        switch (request.type()) {
            case MORNING -> {
                startTime = LocalTime.of(5, 0);
                endTime = LocalTime.of(11, 0);
            }
            case AFTERNOON -> {
                startTime = LocalTime.of(11, 0);
                endTime = LocalTime.of(17, 0);
            }
            case EVENING -> {
                startTime = LocalTime.of(17, 0);
                endTime = LocalTime.of(23, 0);
            }
            default -> throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported check-in type"
            );
        }

        boolean insideAllowedWindow =
                !currentMissionTime.isBefore(startTime)
                        && currentMissionTime.isBefore(endTime);

        if (!insideAllowedWindow) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    request.type()
                            + " check-in is not available at "
                            + currentMissionTime
                            + " mission time. Allowed window: "
                            + startTime
                            + " - "
                            + endTime
            );
        }
    }

    private ZoneId getMissionZoneId() {

        try {
            return ZoneId.of(missionTimeZone);
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Invalid mission time zone: " + missionTimeZone,
                    exception
            );
        }
    }

    private HealthMetric createMetric(
            HealthCheckIn checkIn,
            Astronaut astronaut,
            CheckInMetricRequest request
    ) {

        MetricDefinition.validate(request.metricType(), request.value(), request.unit());

        Instant measuredAt = request.measuredAt() != null
                ? request.measuredAt()
                : Instant.now();

        // Check-in metrics submitted by astronauts are always manual.
        // NASA_OSDR metrics must be created by the internal import process.
        return HealthMetric.builder()
                .astronaut(astronaut)
                .checkIn(checkIn)
                .metricType(request.metricType())
                .value(request.value())
                .unit(request.unit())
                .measuredAt(measuredAt)
                .source(MetricSource.MANUAL)
                .externalReference(request.externalReference())
                .build();
    }

    private HealthCheckInResponse mapToCheckInResponse(
            HealthCheckIn checkIn
    ) {

        List<HealthMetricResponse> metrics =
                healthMetricRepository
                        .findAllByCheckInIdOrderByMeasuredAtDesc(
                                checkIn.getId()
                        )
                        .stream()
                        .map(this::mapToResponse)
                        .toList();

        return new HealthCheckInResponse(
                checkIn.getId(),
                checkIn.getAstronaut().getId(),
                checkIn.getType(),
                checkIn.getCheckInDate(),
                checkIn.getSubmittedAt(),
                checkIn.getSymptomSeverity(),
                checkIn.getReportedSymptoms(),
                checkIn.getObservations(),
                metrics
        );
    }

    @Transactional(readOnly = true)
    public List<HealthCheckInResponse> getAstronautCheckIns(Long astronautId) {
        return healthCheckInRepository.findAllByAstronaut_IdOrderBySubmittedAtDesc(astronautId)
                .stream().map(this::mapToCheckInResponse).toList();
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private HealthMetricResponse mapToResponse(
            HealthMetric metric
    ) {

        return new HealthMetricResponse(
                metric.getId(),
                metric.getAstronaut().getId(),
                metric.getMetricType(),
                metric.getValue(),
                metric.getUnit(),
                metric.getMeasuredAt(),
                metric.getSource(),
                metric.getExternalReference(),
                metric.getSourceDevice(),
                metric.getCreatedAt()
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
}

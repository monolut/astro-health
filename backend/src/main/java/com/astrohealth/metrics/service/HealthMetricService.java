package com.astrohealth.metrics.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.dto.CreateHealthMetricRequest;
import com.astrohealth.metrics.dto.CreateQuickUpdateRequest;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class HealthMetricService {

    private final HealthMetricRepository healthMetricRepository;
    private final AstronautRepository astronautRepository;
    private final UserRepository userRepository;

    // --------------------------------------------------
    // QUICK UPDATE
    // --------------------------------------------------

    @Transactional
    public HealthMetricResponse createQuickUpdate(
            Long astronautId,
            CreateQuickUpdateRequest request
    ) {
        User currentUser = getCurrentUser();

        validateAstronautAccess(currentUser, astronautId);

        Astronaut astronaut = astronautRepository.findById(astronautId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Astronaut not found")
                );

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

        return mapToResponse(savedMetric);
    }

    @Transactional(readOnly = true)
    public List<HealthMetricResponse> getQuickUpdates(Long astronautId) {
        User currentUser = getCurrentUser();

        validateAstronautAccess(currentUser, astronautId);

        return healthMetricRepository
                .findAllByAstronautIdAndCheckInIsNullOrderByMeasuredAtDesc(
                        astronautId
                )
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<HealthMetricResponse> getQuickUpdates(
            Long astronautId,
            Instant from,
            Instant to
    ) {
        User currentUser = getCurrentUser();

        validateAstronautAccess(currentUser, astronautId);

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
                .findAllByAstronautIdAndCheckInIsNullAndMeasuredAtBetweenOrderByMeasuredAtDesc(
                        astronautId,
                        from,
                        to
                )
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // --------------------------------------------------
    // EXISTING METRICS
    // --------------------------------------------------

    @Transactional
    public HealthMetricResponse createMetric(
            Long astronautId,
            CreateHealthMetricRequest request
    ) {
        User currentUser = getCurrentUser();

        validateAstronautAccess(currentUser, astronautId);

        Astronaut astronaut = astronautRepository.findById(astronautId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Astronaut not found")
                );

        HealthMetric metric = HealthMetric.builder()
                .astronaut(astronaut)
                .metricType(request.metricType())
                .value(request.value())
                .unit(request.unit())
                .measuredAt(request.measuredAt())
                .source(request.source())
                .externalReference(request.externalReference())
                .build();

        HealthMetric savedMetric = healthMetricRepository.save(metric);

        return mapToResponse(savedMetric);
    }

    @Transactional(readOnly = true)
    public List<HealthMetricResponse> getAstronautMetrics(
            Long astronautId
    ) {
        User currentUser = getCurrentUser();

        validateAstronautAccess(currentUser, astronautId);

        return healthMetricRepository
                .findAllByAstronautIdOrderByMeasuredAtDesc(astronautId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // --------------------------------------------------
    // AUTHORIZATION
    // --------------------------------------------------

    private User getCurrentUser() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !(authentication.getPrincipal() instanceof User user)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        return user;
    }

    private void validateAstronautAccess(
            User currentUser,
            Long astronautId
    ) {
        if (currentUser.getRole() == UserRole.ASTRONAUT) {

            if (currentUser.getAstronaut() == null
                    || !currentUser.getAstronaut().getId().equals(astronautId)) {
                throw new ResourceNotFoundException("Astronaut not found");
            }

            return;
        }

        if (currentUser.getRole() == UserRole.DOCTOR) {

            boolean belongsToDoctorCrew =
                    userRepository.existsByAstronaut_IdAndCrewId(
                            astronautId,
                            currentUser.getCrewId()
                    );

            if (!belongsToDoctorCrew) {
                throw new ResourceNotFoundException("Astronaut not found");
            }

            return;
        }

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Access denied"
        );
    }

    // --------------------------------------------------
    // MAPPING
    // --------------------------------------------------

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
                metric.getCreatedAt()
        );
    }
}
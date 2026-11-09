package com.astrohealth.metrics.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.dto.CreateHealthMetricRequest;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class HealthMetricService {

    private final HealthMetricRepository healthMetricRepository;
    private final AstronautRepository astronautRepository;
    private final UserRepository userRepository;

    @Transactional
    public HealthMetricResponse createMetric(
            Long astronautId,
            CreateHealthMetricRequest request
    ) {
        User currentUser = getCurrentUser();

        // Only astronauts can submit their own health metrics.
        if (currentUser.getRole() != UserRole.ASTRONAUT) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only astronauts can submit health metrics"
            );
        }

        Long ownAstronautId = currentUser.getAstronaut().getId();

        if (!ownAstronautId.equals(astronautId)) {
            throw new ResourceNotFoundException("Astronaut not found");
        }

        Astronaut astronaut = astronautRepository.findById(ownAstronautId)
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
    public List<HealthMetricResponse> getAstronautMetrics(Long astronautId) {

        User currentUser = getCurrentUser();

        if (currentUser.getRole() == UserRole.ASTRONAUT) {

            Long ownAstronautId = currentUser.getAstronaut().getId();

            if (!ownAstronautId.equals(astronautId)) {
                throw new ResourceNotFoundException("Astronaut not found");
            }

        } else if (currentUser.getRole() == UserRole.DOCTOR) {

            boolean belongsToDoctorCrew =
                    userRepository.existsByAstronaut_IdAndCrewId(
                            astronautId,
                            currentUser.getCrewId()
                    );

            if (!belongsToDoctorCrew) {
                throw new ResourceNotFoundException("Astronaut not found");
            }

        } else {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied"
            );
        }

        return healthMetricRepository
                .findAllByAstronautIdOrderByMeasuredAtDesc(astronautId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    private User getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
                !(authentication.getPrincipal() instanceof User user)) {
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

package com.astrohealth.doctor.service;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DoctorMetricsService {

    private final UserRepository userRepository;
    private final HealthMetricRepository healthMetricRepository;

    @Transactional(readOnly = true)
    public List<HealthMetricResponse> getAstronautMetrics(Long astronautId) {

        User doctor = getCurrentDoctor();

        String crewId = doctor.getCrewId();

        if (crewId == null || crewId.isBlank()) {
            throw new AccessDeniedException(
                    "Doctor is not assigned to a crew"
            );
        }

        boolean belongsToCrew =
                userRepository.existsByAstronaut_IdAndCrewId(
                        astronautId,
                        crewId
                );

        if (!belongsToCrew) {
            throw new AccessDeniedException(
                    "You cannot access this astronaut"
            );
        }

        return healthMetricRepository
                .findAllByAstronautIdOrderByMeasuredAtDesc(astronautId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    private User getCurrentDoctor() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof User user)) {
            throw new AccessDeniedException(
                    "Authenticated user not found"
            );
        }

        if (user.getRole() != UserRole.DOCTOR) {
            throw new AccessDeniedException(
                    "Only doctors can access this resource"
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

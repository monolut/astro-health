
package com.astrohealth.doctor.service;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class DoctorMetricsService {

    private final UserRepository userRepository;
    private final HealthMetricRepository healthMetricRepository;

    @Transactional(readOnly = true)
    public Page<HealthMetricResponse> getAstronautMetrics(
            Long astronautId,
            MetricType metricType,
            MetricSource source,
            LocalDate from,
            LocalDate to,
            int page,
            int size
    ) {

        User doctor = getCurrentDoctor();

        String crewId = doctor.getCrewId();

        if (crewId == null || crewId.isBlank()) {
            throw new AccessDeniedException(
                    "Doctor is not assigned to a crew"
            );
        }

        // Verify that the astronaut belongs to the doctor's crew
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
                                astronautId,
                                metricType,
                                source,
                                from,
                                to
                        ),
                        pageable
                )
                .map(this::mapToResponse);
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
                metric.getSourceDevice(),
                metric.getCreatedAt()
        );
    }
}

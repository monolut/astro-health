
package com.astrohealth.doctor.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.doctor.dto.DoctorAstronautResponse;

import lombok.RequiredArgsConstructor;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DoctorCrewService {

    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<DoctorAstronautResponse> getCrewAstronauts() {

        User doctor = getCurrentDoctor();

        String crewId = doctor.getCrewId();

        if (crewId == null || crewId.isBlank()) {
            throw new AccessDeniedException(
                    "Doctor is not assigned to a crew"
            );
        }

        return userRepository
                .findAllByCrewIdAndRoleAndAstronautIsNotNull(
                        crewId,
                        UserRole.ASTRONAUT
                )
                .stream()
                .map(user -> mapToResponse(user.getAstronaut()))
                .sorted(
                        Comparator.comparing(
                                DoctorAstronautResponse::fullName,
                                Comparator.nullsLast(
                                        String.CASE_INSENSITIVE_ORDER
                                )
                        )
                )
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

    private DoctorAstronautResponse mapToResponse(Astronaut astronaut) {

        return new DoctorAstronautResponse(
                astronaut.getId(),
                astronaut.getFullName(),
                astronaut.getNationality(),
                astronaut.getMissionName()
        );
    }
}

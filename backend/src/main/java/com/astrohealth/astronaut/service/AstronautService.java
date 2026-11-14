
package com.astrohealth.astronaut.service;

import com.astrohealth.astronaut.dto.AstronautResponse;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;

import com.astrohealth.exception.ResourceNotFoundException;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AstronautService {

    private final AstronautRepository astronautRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public AstronautResponse getAstronautById() {

        User currentUser = getCurrentUser();
        Long id = currentUser.getAstronaut().getId();

        Astronaut astronaut = astronautRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Astronaut not found")
                );

        if (currentUser.getRole() == UserRole.ASTRONAUT) {

            if (currentUser.getAstronaut() == null
                    || !currentUser.getAstronaut().getId().equals(id)) {

                throw new ResourceNotFoundException(
                        "Astronaut not found"
                );
            }

        } else if (currentUser.getRole() == UserRole.DOCTOR) {

            boolean belongsToCrew =
                    userRepository.existsByAstronaut_IdAndCrewId(
                            id,
                            currentUser.getCrewId()
                    );

            if (!belongsToCrew) {
                throw new ResourceNotFoundException(
                        "Astronaut not found"
                );
            }

        } else {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied"
            );
        }

        return mapToResponse(astronaut);
    }

    @Transactional(readOnly = true)
    public List<AstronautResponse> getAllAstronauts() {

        User currentUser = getCurrentUser();

        if (currentUser.getRole() == UserRole.ASTRONAUT) {

            if (currentUser.getAstronaut() == null) {
                throw new ResourceNotFoundException(
                        "Astronaut not found"
                );
            }

            return List.of(
                    mapToResponse(currentUser.getAstronaut())
            );
        }

        if (currentUser.getRole() == UserRole.DOCTOR) {

            return userRepository
                    .findAllByCrewIdAndRoleAndAstronautIsNotNull(
                            currentUser.getCrewId(),
                            UserRole.ASTRONAUT
                    )
                    .stream()
                    .map(User::getAstronaut)
                    .map(this::mapToResponse)
                    .toList();
        }

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Access denied"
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

    private AstronautResponse mapToResponse(Astronaut astronaut) {

        return new AstronautResponse(
                astronaut.getId(),
                astronaut.getFullName(),
                astronaut.getNationality(),
                astronaut.getMissionName(),
                astronaut.getCreatedAt()
        );
    }
}

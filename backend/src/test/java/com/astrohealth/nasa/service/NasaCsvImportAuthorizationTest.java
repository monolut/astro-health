package com.astrohealth.nasa.service;

import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class NasaCsvImportAuthorizationTest {
    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void doctorCannotImportNasaMeasurementsForAnAstronautOutsideTheirCrew() {
        AstronautRepository astronauts = mock(AstronautRepository.class);
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        UserRepository users = mock(UserRepository.class);
        NasaCsvParser parser = mock(NasaCsvParser.class);
        User doctor = User.builder().role(UserRole.DOCTOR).crewId("CREW-A").build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(doctor, "", java.util.List.of()));
        when(users.existsByAstronaut_IdAndCrewId(29L, "CREW-A")).thenReturn(false);

        NasaCsvImportService service = new NasaCsvImportService(parser, astronauts, metrics, users);
        MockMultipartFile file = new MockMultipartFile("file", "demo.csv", "text/csv", "data".getBytes());

        assertThrows(AccessDeniedException.class, () -> service.importCsv(29L, "OSD-DEMO", file));
        verifyNoInteractions(astronauts, metrics, parser);
    }
}

package com.astrohealth.ai.longitudinal.service;

import com.astrohealth.ai.longitudinal.dto.CreateCareInstructionRequest;
import com.astrohealth.ai.longitudinal.repository.CareInstructionRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.chat.repository.ChatMessageRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CareInstructionServiceTest {
    @AfterEach void clearSecurity() { SecurityContextHolder.clearContext(); }

    @Test void doctorCannotCreateCareInstructionForAstronautOutsideTheirCrew() {
        var doctor = User.builder().id(UUID.randomUUID()).role(UserRole.DOCTOR).crewId("CREW-A").build();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(doctor, null));
        var targetAstronaut = User.builder().id(UUID.randomUUID()).role(UserRole.ASTRONAUT).crewId("CREW-B").build();
        var users = mock(UserRepository.class);
        var instructions = mock(CareInstructionRepository.class);
        when(users.findByAstronaut_IdAndRole(17L, UserRole.ASTRONAUT)).thenReturn(Optional.of(targetAstronaut));
        var service = new CareInstructionService(instructions, users, mock(ChatMessageRepository.class));

        var error = assertThrows(ResponseStatusException.class,
                () -> service.create(17L, new CreateCareInstructionRequest("Record a daily measurement", "daily", null, null, null)));

        assertEquals(404, error.getStatusCode().value());
        verifyNoInteractions(instructions);
    }
}

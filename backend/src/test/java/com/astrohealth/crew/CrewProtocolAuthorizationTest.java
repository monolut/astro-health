package com.astrohealth.crew;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.crew.ai.CrewOptimizationService;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class CrewProtocolAuthorizationTest {
    private CrewProtocolService service(){return new CrewProtocolService(mock(UserRepository.class),mock(AstronautRepository.class),mock(CrewMedicalEventRepository.class),mock(CrewTaskRepository.class),mock(CrewScheduleRepository.class),mock(HealthMetricRepository.class),mock(AstronautQualificationRepository.class),mock(CrewAlertRepository.class),mock(CrewScheduleAcknowledgmentRepository.class),mock(CrewOptimizationService.class),new ObjectMapper());}
    private void authenticate(UserRole role){User user=User.builder().id(UUID.randomUUID()).role(role).crewId("crew").astronaut(role==UserRole.ASTRONAUT?Astronaut.builder().id(7L).fullName("Member").build():null).build();SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(user,null,List.of()));}
    @AfterEach void clear(){SecurityContextHolder.clearContext();}
    @Test void astronautCannotReadCommanderOverview(){authenticate(UserRole.ASTRONAUT);assertThrows(AccessDeniedException.class,()->service().overview());}
    @Test void doctorCannotApproveOperationalSchedule(){authenticate(UserRole.DOCTOR);assertThrows(AccessDeniedException.class,()->service().review(1L,true));}
    @Test void astronautCannotManageMedicalRestrictions(){authenticate(UserRole.ASTRONAUT);assertThrows(AccessDeniedException.class,()->service().createEvent(java.util.Map.of()));}
}

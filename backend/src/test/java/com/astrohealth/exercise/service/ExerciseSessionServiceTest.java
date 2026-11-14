package com.astrohealth.exercise.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.exercise.dto.CreateExerciseSessionRequest;
import com.astrohealth.exercise.entity.ExerciseSession;
import com.astrohealth.exercise.enums.ExerciseType;
import com.astrohealth.exercise.repository.ExerciseSessionRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import com.astrohealth.auth.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ExerciseSessionServiceTest {

    @Test
    void createDerivesAstronautFromAuthenticatedUserService() {
        ExerciseSessionRepository repository = mock(ExerciseSessionRepository.class);
        HealthMetricService currentUser = mock(HealthMetricService.class);
        Astronaut astronaut = Astronaut.builder().id(7L).build();
        when(currentUser.getCurrentAstronaut()).thenReturn(astronaut);
        when(repository.save(any(ExerciseSession.class))).thenAnswer(call -> call.getArgument(0));
        ExerciseSessionService service = new ExerciseSessionService(repository, currentUser, mock(UserRepository.class));

        var response = service.create(request(ExerciseType.TREADMILL, 135, 150));

        assertEquals(ExerciseType.TREADMILL, response.exerciseType());
        var saved = org.mockito.ArgumentCaptor.forClass(ExerciseSession.class);
        verify(repository).save(saved.capture());
        assertSame(astronaut, saved.getValue().getAstronaut());
        assertEquals(7L, saved.getValue().getAstronaut().getId());
    }

    @Test
    void rejectsMaximumHeartRateBelowAverage() {
        ExerciseSessionRepository repository = mock(ExerciseSessionRepository.class);
        HealthMetricService currentUser = mock(HealthMetricService.class);
        ExerciseSessionService service = new ExerciseSessionService(repository, currentUser, mock(UserRepository.class));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.create(request(ExerciseType.TREADMILL, 155, 150)));

        assertEquals(400, error.getStatusCode().value());
        verifyNoInteractions(repository, currentUser);
    }

    @Test
    void hidesSessionOwnedByAnotherAstronaut() {
        ExerciseSessionRepository repository = mock(ExerciseSessionRepository.class);
        HealthMetricService currentUser = mock(HealthMetricService.class);
        when(currentUser.getCurrentAstronaut()).thenReturn(Astronaut.builder().id(7L).build());
        when(repository.findById(19L)).thenReturn(Optional.of(ExerciseSession.builder()
                .id(19L).astronaut(Astronaut.builder().id(8L).build()).build()));
        ExerciseSessionService service = new ExerciseSessionService(repository, currentUser, mock(UserRepository.class));

        assertThrows(ResourceNotFoundException.class, () -> service.getSession(19L));
    }

    private CreateExerciseSessionRequest request(ExerciseType type, int average, int maximum) {
        return new CreateExerciseSessionRequest(
                type, "Intervals", Instant.parse("2026-11-14T12:00:00Z"), 30, null,
                average, maximum, null, null, null, null, null, null, null
        );
    }
}

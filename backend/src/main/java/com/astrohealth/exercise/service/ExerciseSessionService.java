package com.astrohealth.exercise.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.exercise.dto.CreateExerciseSessionRequest;
import com.astrohealth.exercise.dto.ExerciseSessionResponse;
import com.astrohealth.exercise.dto.ExerciseStatisticsResponse;
import com.astrohealth.exercise.entity.ExerciseSession;
import com.astrohealth.exercise.enums.ExerciseType;
import com.astrohealth.exercise.repository.ExerciseSessionRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ExerciseSessionService {

    private final ExerciseSessionRepository repository;
    private final HealthMetricService healthMetricService;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<ExerciseSessionResponse> mine(Instant from, Instant to) { return getHistory(from, to); }

    @Transactional(readOnly = true)
    public List<ExerciseSessionResponse> forAstronaut(Long astronautId, Instant from, Instant to) {
        User doctor = currentUser();
        if (doctor.getRole() != UserRole.DOCTOR) throw new AccessDeniedException("Doctor account required");
        User astronaut = userRepository.findByAstronaut_IdAndRole(astronautId, UserRole.ASTRONAUT)
                .filter(u -> doctor.getCrewId() != null && doctor.getCrewId().equals(u.getCrewId()))
                .orElseThrow(() -> new ResourceNotFoundException("Astronaut not found"));
        if (from != null && to != null && from.isAfter(to)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "'from' must be before or equal to 'to'");
        List<ExerciseSession> sessions;
        if (from != null && to != null) sessions = repository.findAllByAstronautIdAndStartedAtBetweenOrderByStartedAtDesc(astronautId, from, to);
        else if (from != null) sessions = repository.findAllByAstronautIdAndStartedAtGreaterThanEqualOrderByStartedAtDesc(astronautId, from);
        else if (to != null) sessions = repository.findAllByAstronautIdAndStartedAtLessThanEqualOrderByStartedAtDesc(astronautId, to);
        else sessions = repository.findAllByAstronautIdOrderByStartedAtDesc(astronautId);
        return sessions.stream().map(this::toResponse).toList();
    }

    @Transactional
    public ExerciseSessionResponse seedDemo(Astronaut astronaut, Instant startedAt, String type, int duration,
                                             int effort, int heartRate, String notes) {
        var existing = repository.findFirstByAstronaut_IdAndStartedAtAndSource(
                astronaut.getId(), startedAt, com.astrohealth.metrics.enums.MetricSource.SIMULATED);
        if (existing.isPresent()) return toResponse(existing.get());
        ExerciseType exerciseType = "Resistance".equalsIgnoreCase(type) ? ExerciseType.RESISTANCE_DEVICE : ExerciseType.TREADMILL;
        ExerciseSession session = ExerciseSession.builder().astronaut(astronaut).exerciseType(exerciseType)
                .source(com.astrohealth.metrics.enums.MetricSource.SIMULATED)
                .name("DEMO / SIMULATED " + type).startedAt(startedAt).durationMinutes(duration)
                .intensity(effort >= 4 ? com.astrohealth.exercise.enums.ExerciseIntensity.HIGH : com.astrohealth.exercise.enums.ExerciseIntensity.MODERATE)
                .averageHeartRate(heartRate).maximumHeartRate(Math.min(250, heartRate + 12))
                .setCount(exerciseType == ExerciseType.RESISTANCE_DEVICE ? 3 : null)
                .repetitionCount(exerciseType == ExerciseType.RESISTANCE_DEVICE ? 10 : null).notes(notes).build();
        return toResponse(repository.save(session));
    }

    @Transactional
    public ExerciseSessionResponse create(CreateExerciseSessionRequest request) {
        validate(request);
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        ExerciseSession session = ExerciseSession.builder()
                .astronaut(astronaut)
                .source(com.astrohealth.metrics.enums.MetricSource.MANUAL)
                .exerciseType(request.exerciseType())
                .name(request.name().trim())
                .startedAt(request.startedAt())
                .durationMinutes(request.durationMinutes())
                .intensity(request.intensity())
                .averageHeartRate(request.averageHeartRate())
                .maximumHeartRate(request.maximumHeartRate())
                .distanceKm(request.distanceKm())
                .speedKph(request.speedKph())
                .workloadWatts(request.workloadWatts())
                .resistanceLoadKg(request.resistanceLoadKg())
                .setCount(request.setCount())
                .repetitionCount(request.repetitionCount())
                .notes(request.notes() == null || request.notes().isBlank() ? null : request.notes().trim())
                .build();
        return toResponse(repository.save(session));
    }

    @Transactional(readOnly = true)
    public List<ExerciseSessionResponse> getHistory(Instant from, Instant to) {
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "'from' must be before or equal to 'to'");
        }
        List<ExerciseSession> sessions;
        if (from != null && to != null) {
            sessions = repository.findAllByAstronautIdAndStartedAtBetweenOrderByStartedAtDesc(
                    astronaut.getId(), from, to
            );
        } else if (from != null) {
            sessions = repository.findAllByAstronautIdAndStartedAtGreaterThanEqualOrderByStartedAtDesc(
                    astronaut.getId(), from
            );
        } else if (to != null) {
            sessions = repository.findAllByAstronautIdAndStartedAtLessThanEqualOrderByStartedAtDesc(
                    astronaut.getId(), to
            );
        } else {
            sessions = repository.findAllByAstronautIdOrderByStartedAtDesc(astronaut.getId());
        }
        return sessions.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ExerciseSessionResponse getSession(Long id) {
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        ExerciseSession session = repository.findById(id)
                .filter(item -> item.getAstronaut().getId().equals(astronaut.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("Exercise session not found"));
        return toResponse(session);
    }

    @Transactional(readOnly = true)
    public ExerciseStatisticsResponse getStatistics() {
        Instant now = Instant.now();
        LocalDate todayUtc = now.atZone(ZoneOffset.UTC).toLocalDate();
        Instant todayStart = todayUtc.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant weekStart = todayUtc.minusDays(6).atStartOfDay(ZoneOffset.UTC).toInstant();
        List<ExerciseSessionResponse> today = getHistory(todayStart, now);
        List<ExerciseSessionResponse> week = getHistory(weekStart, now);
        long cardio = week.stream().filter(s -> isCardio(s.exerciseType()))
                .mapToLong(ExerciseSessionResponse::durationMinutes).sum();
        long resistance = week.stream().filter(s -> s.exerciseType() == ExerciseType.RESISTANCE_DEVICE)
                .mapToLong(ExerciseSessionResponse::durationMinutes).sum();
        return new ExerciseStatisticsResponse(
                today.size(), today.stream().mapToLong(ExerciseSessionResponse::durationMinutes).sum(),
                week.size(), week.stream().mapToLong(ExerciseSessionResponse::durationMinutes).sum(),
                cardio, resistance
        );
    }

    private void validate(CreateExerciseSessionRequest request) {
        if (request.averageHeartRate() != null && request.maximumHeartRate() != null
                && request.maximumHeartRate() < request.averageHeartRate()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "maximumHeartRate must be greater than or equal to averageHeartRate");
        }
        if ((request.setCount() == null) != (request.repetitionCount() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "setCount and repetitionCount must be provided together");
        }
        if (request.exerciseType() != ExerciseType.TREADMILL
                && (request.distanceKm() != null || request.speedKph() != null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "distanceKm and speedKph are only valid for treadmill sessions");
        }
        if (request.exerciseType() != ExerciseType.CYCLE_ERGOMETER && request.workloadWatts() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "workloadWatts is only valid for cycle ergometer sessions");
        }
        if (request.exerciseType() != ExerciseType.RESISTANCE_DEVICE
                && (request.resistanceLoadKg() != null || request.setCount() != null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "resistanceLoadKg, setCount and repetitionCount are only valid for resistance-device sessions");
        }
    }

    private boolean isCardio(ExerciseType type) {
        return type == ExerciseType.TREADMILL || type == ExerciseType.CYCLE_ERGOMETER;
    }

    private ExerciseSessionResponse toResponse(ExerciseSession session) {
        return new ExerciseSessionResponse(
                session.getId(), session.getExerciseType(), session.getName(), session.getStartedAt(),
                session.getDurationMinutes(), session.getIntensity(), session.getAverageHeartRate(),
                session.getMaximumHeartRate(), session.getDistanceKm(), session.getSpeedKph(),
                session.getWorkloadWatts(), session.getResistanceLoadKg(), session.getSetCount(),
                session.getRepetitionCount(), session.getNotes(), session.getCreatedAt(), session.getSource()
        );
    }

    private User currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) throw new AccessDeniedException("Authentication required");
        return user;
    }
}

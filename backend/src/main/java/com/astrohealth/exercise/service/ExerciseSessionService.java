package com.astrohealth.exercise.service;

import com.astrohealth.analytics.service.HealthAnalyticsService;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.exercise.dto.CreateExerciseSessionRequest;
import com.astrohealth.exercise.dto.ExerciseSessionResponse;
import com.astrohealth.exercise.entity.ExerciseSession;
import com.astrohealth.exercise.repository.ExerciseSessionRepository;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service @RequiredArgsConstructor
public class ExerciseSessionService {
    private final ExerciseSessionRepository repository;
    private final HealthMetricService healthMetricService;
    private final HealthAnalyticsService analytics;
    private final HealthMetricRepository metricRepository;

    @Transactional
    public ExerciseSessionResponse create(CreateExerciseSessionRequest request) {
        Astronaut astronaut = healthMetricService.getCurrentAstronaut();
        ExerciseSession saved = repository.save(ExerciseSession.builder().astronaut(astronaut)
                .exerciseType(request.exerciseType().trim()).durationMinutes(request.durationMinutes())
                .intensity(request.intensity()).recoveryScore(request.recoveryScore())
                .startedAt(request.startedAt()).notes(clean(request.notes())).source(MetricSource.MANUAL).build());
        metricRepository.saveAll(projectionMetrics(saved));
        return map(saved);
    }

    @Transactional(readOnly = true)
    public List<ExerciseSessionResponse> forAstronaut(Long astronautId, Instant from, Instant to) {
        validatePeriod(from, to);
        analytics.authorizeDoctorAstronaut(astronautId);
        if (from != null && to != null) return repository.findAllByAstronaut_IdAndStartedAtGreaterThanEqualAndStartedAtLessThanOrderByStartedAtDesc(astronautId, from, to).stream().map(this::map).toList();
        return repository.findAllByAstronaut_IdOrderByStartedAtDesc(astronautId).stream().map(this::map).toList();
    }

    @Transactional(readOnly = true)
    public List<ExerciseSessionResponse> mine(Instant from, Instant to) {
        validatePeriod(from, to);
        Long id = healthMetricService.getCurrentAstronaut().getId();
        if (from != null && to != null) return repository.findAllByAstronaut_IdAndStartedAtGreaterThanEqualAndStartedAtLessThanOrderByStartedAtDesc(id, from, to).stream().map(this::map).toList();
        return repository.findAllByAstronaut_IdOrderByStartedAtDesc(id).stream().map(this::map).toList();
    }

    public void seedDemo(Astronaut astronaut, Instant startedAt, String type, int duration, int intensity, int recovery, String notes) {
        ExerciseSession saved = repository.save(ExerciseSession.builder().astronaut(astronaut).startedAt(startedAt)
                .exerciseType(type).durationMinutes(duration).intensity(intensity).recoveryScore(recovery)
                .notes(notes).source(MetricSource.SIMULATED).build());
        metricRepository.saveAll(projectionMetrics(saved));
    }

    private List<HealthMetric> projectionMetrics(ExerciseSession session) {
        String reference = "exercise-session:" + session.getId();
        List<HealthMetric> metrics = new java.util.ArrayList<>();
        metrics.add(projection(session, MetricType.EXERCISE_DURATION, session.getDurationMinutes(), "min", reference));
        metrics.add(projection(session, MetricType.EXERCISE_INTENSITY, session.getIntensity(), "score_1_5", reference));
        if (session.getRecoveryScore() != null) metrics.add(projection(session, MetricType.POST_EXERCISE_RECOVERY, session.getRecoveryScore(), "%", reference));
        return metrics;
    }

    private HealthMetric projection(ExerciseSession session, MetricType type, Number value, String unit, String reference) {
        return HealthMetric.builder().astronaut(session.getAstronaut()).metricType(type)
                .value(new java.math.BigDecimal(value.toString())).unit(unit).measuredAt(session.getStartedAt())
                .source(session.getSource()).externalReference(reference).build();
    }

    private String clean(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private void validatePeriod(Instant from, Instant to) {
        if ((from == null) != (to == null)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Both from and to are required");
        if (from != null && from.isAfter(to)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "from must be before or equal to to");
    }
    private ExerciseSessionResponse map(ExerciseSession s) { return new ExerciseSessionResponse(s.getId(), s.getAstronaut().getId(), s.getExerciseType(), s.getDurationMinutes(), s.getIntensity(), s.getRecoveryScore(), s.getStartedAt(), s.getNotes(), s.getSource()); }
}

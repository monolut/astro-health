package com.astrohealth.exercise.repository;

import com.astrohealth.exercise.entity.ExerciseSession;
import com.astrohealth.metrics.enums.MetricSource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ExerciseSessionRepository extends JpaRepository<ExerciseSession, Long> {

    Optional<ExerciseSession> findFirstByAstronaut_IdAndStartedAtAndSource(
            Long astronautId, Instant startedAt, MetricSource source);

    List<ExerciseSession> findAllByAstronautIdOrderByStartedAtDesc(Long astronautId);

    List<ExerciseSession> findAllByAstronautIdAndStartedAtGreaterThanEqualOrderByStartedAtDesc(
            Long astronautId, Instant from
    );

    List<ExerciseSession> findAllByAstronautIdAndStartedAtLessThanEqualOrderByStartedAtDesc(
            Long astronautId, Instant to
    );

    List<ExerciseSession> findAllByAstronautIdAndStartedAtBetweenOrderByStartedAtDesc(
            Long astronautId, Instant from, Instant to
    );
}

package com.astrohealth.exercise.repository;

import com.astrohealth.exercise.entity.ExerciseSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface ExerciseSessionRepository extends JpaRepository<ExerciseSession, Long> {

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

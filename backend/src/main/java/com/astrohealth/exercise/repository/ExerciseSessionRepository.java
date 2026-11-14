package com.astrohealth.exercise.repository;

import com.astrohealth.exercise.entity.ExerciseSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;

public interface ExerciseSessionRepository extends JpaRepository<ExerciseSession, Long> {
    List<ExerciseSession> findAllByAstronaut_IdOrderByStartedAtDesc(Long astronautId);
    List<ExerciseSession> findAllByAstronaut_IdAndStartedAtGreaterThanEqualAndStartedAtLessThanOrderByStartedAtDesc(
            Long astronautId, Instant from, Instant to);
}

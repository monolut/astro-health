package com.astrohealth.crew;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;
public interface AstronautQualificationRepository extends JpaRepository<AstronautQualification,Long> {
    List<AstronautQualification> findAllByAstronaut_IdIn(List<Long> ids);
    @Query("select (count(q) > 0) from AstronautQualification q where q.astronaut.id = :id and lower(q.qualification) = lower(:qualification) and q.verified = true and (q.expiresAt is null or q.expiresAt > :now)")
    boolean hasCurrentVerifiedQualification(@Param("id") Long id,@Param("qualification") String qualification,@Param("now") Instant now);
}

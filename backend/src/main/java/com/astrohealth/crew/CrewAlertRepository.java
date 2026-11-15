package com.astrohealth.crew;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CrewAlertRepository extends JpaRepository<CrewAlert,Long> {
    List<CrewAlert> findAllByCrewIdOrderByCreatedAtDesc(String crewId);
    Optional<CrewAlert> findByDedupKey(String key);
}

package com.astrohealth.crew;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CrewScheduleRepository extends JpaRepository<CrewSchedule,Long> { Optional<CrewSchedule> findFirstByCrewIdOrderByGeneratedAtDesc(String crewId); List<CrewSchedule> findAllByCrewIdOrderByGeneratedAtDesc(String crewId); }

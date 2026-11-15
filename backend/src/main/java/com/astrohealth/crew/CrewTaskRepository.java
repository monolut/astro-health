package com.astrohealth.crew;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface CrewTaskRepository extends JpaRepository<CrewTask,Long> { List<CrewTask> findAllByCrewIdOrderByIdAsc(String crewId); }

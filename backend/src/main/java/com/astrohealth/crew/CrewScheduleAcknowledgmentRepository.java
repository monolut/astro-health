package com.astrohealth.crew;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface CrewScheduleAcknowledgmentRepository extends JpaRepository<CrewScheduleAcknowledgment,Long> {
    Optional<CrewScheduleAcknowledgment> findBySchedule_IdAndUser_Id(Long scheduleId,UUID userId);
    List<CrewScheduleAcknowledgment> findAllByUser_IdAndSchedule_CrewIdOrderByAcknowledgedAtDesc(UUID userId,String crewId);
}

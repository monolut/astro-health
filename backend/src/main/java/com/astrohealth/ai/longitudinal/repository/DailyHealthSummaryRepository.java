package com.astrohealth.ai.longitudinal.repository;
import com.astrohealth.ai.longitudinal.entity.DailyHealthSummary;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
public interface DailyHealthSummaryRepository extends JpaRepository<DailyHealthSummary, Long> {
    Optional<DailyHealthSummary> findByAstronaut_IdAndMissionDate(Long astronautId, LocalDate date);
    List<DailyHealthSummary> findTop30ByAstronaut_IdOrderByMissionDateDesc(Long astronautId);
}

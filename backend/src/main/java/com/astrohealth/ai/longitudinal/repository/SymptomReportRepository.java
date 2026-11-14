package com.astrohealth.ai.longitudinal.repository;
import com.astrohealth.ai.longitudinal.entity.SymptomReport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
public interface SymptomReportRepository extends JpaRepository<SymptomReport, Long> {
    List<SymptomReport> findTop100ByAstronaut_IdOrderByReportedAtDesc(Long astronautId);
    List<SymptomReport> findAllByAstronaut_IdAndReportedAtGreaterThanEqualOrderByReportedAtDesc(Long astronautId, Instant from);
    List<SymptomReport> findTop100ByAstronaut_IdAndSymptomKeyOrderByReportedAtDesc(Long astronautId, String symptomKey);
}

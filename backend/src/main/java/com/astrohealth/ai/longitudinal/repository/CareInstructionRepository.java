package com.astrohealth.ai.longitudinal.repository;
import com.astrohealth.ai.longitudinal.entity.CareInstruction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface CareInstructionRepository extends JpaRepository<CareInstruction, Long> {
    List<CareInstruction> findAllByAstronaut_IdOrderByCreatedAtDesc(Long astronautId);
}

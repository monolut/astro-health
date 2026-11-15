package com.astrohealth.crew;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface CrewMedicalEventRepository extends JpaRepository<MedicalEvent,Long> { List<MedicalEvent> findAllByAstronaut_IdInOrderByCreatedAtDesc(List<Long> ids); }

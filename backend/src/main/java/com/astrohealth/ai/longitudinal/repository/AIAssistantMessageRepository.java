package com.astrohealth.ai.longitudinal.repository;
import com.astrohealth.ai.longitudinal.entity.AIAssistantMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AIAssistantMessageRepository extends JpaRepository<AIAssistantMessage, Long> {
    List<AIAssistantMessage> findAllByAstronaut_Id(Long astronautId, Pageable pageable);
}

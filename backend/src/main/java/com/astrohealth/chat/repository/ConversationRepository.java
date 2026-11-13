package com.astrohealth.chat.repository;

import com.astrohealth.chat.entity.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {
    Optional<Conversation> findByAstronaut_IdAndDoctor_Id(Long astronautId, UUID doctorId);
    List<Conversation> findAllByAstronaut_IdOrderByCreatedAtDesc(Long astronautId);
    List<Conversation> findAllByDoctor_IdOrderByCreatedAtDesc(UUID doctorId);
    Optional<Conversation> findByIdAndAstronaut_Id(Long id, Long astronautId);
    Optional<Conversation> findByIdAndDoctor_Id(Long id, UUID doctorId);
}

package com.astrohealth.chat.repository;

import com.astrohealth.chat.entity.ChatMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;
import com.astrohealth.auth.entity.UserRole;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    Page<ChatMessage> findAllByConversation_Id(Long conversationId, Pageable pageable);

    java.util.Optional<ChatMessage> findFirstByConversation_IdOrderByCreatedAtDescIdDesc(Long conversationId);

    long countByConversation_IdAndSender_IdNotAndReadAtIsNull(Long conversationId, UUID readerId);

    @EntityGraph(attributePaths = {"sender", "conversation"})
    java.util.List<ChatMessage> findTop50ByConversation_Astronaut_IdAndSender_RoleOrderByCreatedAtDesc(Long astronautId, UserRole role);

    @Modifying
    @Query("update ChatMessage m set m.readAt = :readAt where m.conversation.id = :conversationId and m.sender.id = :senderId and m.readAt is null")
    int markUnreadAsRead(@Param("conversationId") Long conversationId,
                         @Param("senderId") UUID senderId,
                         @Param("readAt") Instant readAt);
}

package com.astrohealth.chat.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.chat.dto.*;
import com.astrohealth.chat.entity.ChatMessage;
import com.astrohealth.chat.entity.Conversation;
import com.astrohealth.chat.repository.ChatMessageRepository;
import com.astrohealth.chat.repository.ConversationRepository;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service @RequiredArgsConstructor
public class ChatService {
    private static final String NOTICE = "Chat is not an emergency communication channel. Follow the mission's established emergency procedures for urgent situations.";
    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<ConversationResponse> list() {
        User u = currentUser();
        List<Conversation> items = u.getRole() == UserRole.ASTRONAUT
                ? conversationRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(astronaut(u).getId())
                : conversationRepository.findAllByDoctor_IdOrderByCreatedAtDesc(u.getId());
        return items.stream().filter(c -> isCurrentlyAssigned(c)).map(this::conversationDto).toList();
    }

    @Transactional(readOnly = true)
    public ConversationResponse getConversation(Long id) {
        return conversationDto(authorizedConversation(id));
    }

    @Transactional
    public ConversationResponse openForAstronaut(UUID doctorId) {
        User astronautUser = requireRole(UserRole.ASTRONAUT);
        User doctor = userRepository.findById(doctorId).filter(u -> u.getRole() == UserRole.DOCTOR)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation participant not found"));
        Astronaut a = astronaut(astronautUser);
        requireAssigned(astronautUser, doctor);
        return conversationDto(conversationRepository.findByAstronaut_IdAndDoctor_Id(a.getId(), doctor.getId())
                .orElseGet(() -> conversationRepository.save(Conversation.builder().astronaut(a).doctor(doctor).build())));
    }

    @Transactional
    public ConversationResponse openForDoctor(Long astronautId) {
        User doctor = requireRole(UserRole.DOCTOR);
        User au = userRepository.findByAstronaut_IdAndRole(astronautId, UserRole.ASTRONAUT)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation participant not found"));
        requireAssigned(au, doctor);
        return conversationDto(conversationRepository.findByAstronaut_IdAndDoctor_Id(astronautId, doctor.getId())
                .orElseGet(() -> conversationRepository.save(Conversation.builder().astronaut(au.getAstronaut()).doctor(doctor).build())));
    }

    @Transactional(readOnly = true)
    public MessagePageResponse messages(Long id, int page, int size) {
        if (page < 0 || size < 1 || size > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page must be non-negative and size must be between 1 and 100");
        Conversation c = authorizedConversation(id);
        Page<ChatMessage> result = messageRepository.findAllByConversation_Id(c.getId(), PageRequest.of(page, size, Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id"))));
        return new MessagePageResponse(result.getContent().stream().map(this::messageDto).toList(), page, size, result.getTotalElements(), result.getTotalPages());
    }

    @Transactional
    public ChatMessageResponse send(Long id, ChatMessageRequest request) {
        User sender = currentUser();
        Conversation c = authorizedConversation(id);
        ChatMessage saved = messageRepository.save(ChatMessage.builder().conversation(c).sender(sender).content(request.content().trim()).build());
        return messageDto(saved);
    }

    @Transactional
    public int markRead(Long id) {
        User reader = currentUser();
        Conversation conversation = authorizedConversation(id);
        UUID senderId = reader.getRole() == UserRole.ASTRONAUT
                ? conversation.getDoctor().getId()
                : userRepository.findByAstronaut_IdAndRole(conversation.getAstronaut().getId(), UserRole.ASTRONAUT)
                    .orElseThrow(() -> new ResourceNotFoundException("Conversation not found")).getId();
        return messageRepository.markUnreadAsRead(id, senderId, Instant.now());
    }

    private Conversation authorizedConversation(Long id) {
        User u = currentUser();
        Conversation c = (u.getRole() == UserRole.ASTRONAUT
                ? conversationRepository.findByIdAndAstronaut_Id(id, astronaut(u).getId())
                : conversationRepository.findByIdAndDoctor_Id(id, u.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        if (!isCurrentlyAssigned(c)) throw new ResourceNotFoundException("Conversation not found");
        return c;
    }
    private User currentUser() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof User u)) throw new AccessDeniedException("Authentication required");
        return u;
    }
    private User requireRole(UserRole role) {
        User u = currentUser();
        if (u.getRole() != role) throw new AccessDeniedException("This resource is not available to this role");
        return u;
    }
    private Astronaut astronaut(User u) {
        if (u.getAstronaut() == null) throw new ResourceNotFoundException("Astronaut not found");
        return u.getAstronaut();
    }
    private void requireAssigned(User astronaut, User doctor) {
        if (astronaut.getCrewId() == null || astronaut.getCrewId().isBlank()
                || !astronaut.getCrewId().equals(doctor.getCrewId()))
            throw new ResourceNotFoundException("Conversation participant not found");
    }
    private boolean isCurrentlyAssigned(Conversation c) {
        if (c.getDoctor() == null || c.getAstronaut() == null) return false;
        return userRepository.findByAstronaut_IdAndRole(c.getAstronaut().getId(), UserRole.ASTRONAUT)
                .map(au -> au.getCrewId() != null && au.getCrewId().equals(c.getDoctor().getCrewId()))
                .orElse(false);
    }
    private ConversationResponse conversationDto(Conversation c) {
        ChatMessage latest = messageRepository.findFirstByConversation_IdOrderByCreatedAtDescIdDesc(c.getId()).orElse(null);
        User reader = currentUser();
        return new ConversationResponse(c.getId(), c.getAstronaut().getId(), c.getAstronaut().getFullName(),
                c.getDoctor().getId(), c.getCreatedAt(), NOTICE, c.getDoctor().getEmail(),
                c.getAstronaut().getMissionName(), latest == null ? null : latest.getContent(),
                latest == null ? null : latest.getCreatedAt(),
                messageRepository.countByConversation_IdAndSender_IdNotAndReadAtIsNull(c.getId(), reader.getId()));
    }
    private ChatMessageResponse messageDto(ChatMessage m) {
        return new ChatMessageResponse(m.getId(), m.getConversation().getId(), m.getSender().getId(), m.getSender().getRole(), m.getContent(), m.getCreatedAt(), m.getReadAt());
    }
}

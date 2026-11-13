package com.astrohealth.chat.dto;

import com.astrohealth.auth.entity.UserRole;
import java.time.Instant;
import java.util.UUID;

public record ChatMessageResponse(Long id, Long conversationId, UUID senderId,
                                  UserRole senderRole, String content,
                                  Instant createdAt, Instant readAt) {}

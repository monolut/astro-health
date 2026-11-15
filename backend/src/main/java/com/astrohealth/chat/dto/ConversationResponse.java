package com.astrohealth.chat.dto;

import java.time.Instant;
import java.util.UUID;

public record ConversationResponse(Long id, Long astronautId, String astronautName,
                                   UUID doctorId, Instant createdAt,
                                   String notice, String doctorEmail, String missionName,
                                   String latestMessagePreview, Instant latestMessageAt,
                                   long unreadCount) {}

package com.astrohealth.chat.dto;

import java.util.List;

public record MessagePageResponse(List<ChatMessageResponse> messages, int page,
                                  int size, long totalElements, int totalPages) {}

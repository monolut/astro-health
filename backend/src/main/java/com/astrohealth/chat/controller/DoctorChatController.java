package com.astrohealth.chat.controller;

import com.astrohealth.chat.dto.*;
import com.astrohealth.chat.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/doctors/me/conversations")
@RequiredArgsConstructor
@CrossOrigin("*")
public class DoctorChatController {
    private final ChatService chatService;
    @GetMapping public List<ConversationResponse> list() { return chatService.list(); }
    @GetMapping("/{conversationId}") public ConversationResponse get(@PathVariable Long conversationId) { return chatService.getConversation(conversationId); }
    @PostMapping("/with-astronaut/{astronautId}") public ConversationResponse open(@PathVariable Long astronautId) { return chatService.openForDoctor(astronautId); }
    @GetMapping("/{conversationId}/messages") public MessagePageResponse messages(@PathVariable Long conversationId, @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="50") int size) { return chatService.messages(conversationId, page, size); }
    @PostMapping("/{conversationId}/messages") public ChatMessageResponse send(@PathVariable Long conversationId, @Valid @RequestBody ChatMessageRequest request) { return chatService.send(conversationId, request); }
    @PatchMapping("/{conversationId}/read") public Map<String, Integer> read(@PathVariable Long conversationId) { return Map.of("updatedMessages", chatService.markRead(conversationId)); }
}

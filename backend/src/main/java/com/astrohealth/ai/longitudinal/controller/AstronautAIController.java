package com.astrohealth.ai.longitudinal.controller;
import com.astrohealth.ai.longitudinal.dto.AssistantChatRequest;
import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.*;
import com.astrohealth.ai.longitudinal.dto.ReportSymptomRequest;
import com.astrohealth.ai.longitudinal.service.CareInstructionService;
import com.astrohealth.ai.longitudinal.service.LocalHealthAssistantService;
import com.astrohealth.ai.longitudinal.service.LongitudinalIntelligenceService;
import com.astrohealth.ai.voice.VoiceAssistantService;
import com.astrohealth.ai.voice.VoiceAssistantService.VoiceReply;
import com.astrohealth.ai.voice.VoiceAssistantService.VoiceStatus;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.time.LocalDate;
import java.util.List;
@RestController @RequestMapping("/api/v1/astronauts/me/ai") @RequiredArgsConstructor
public class AstronautAIController {
    private final LongitudinalIntelligenceService intelligence;
    private final LocalHealthAssistantService assistant;
    private final CareInstructionService instructions;
    private final VoiceAssistantService voice;
    @PostMapping("/symptoms") public Symptom reportSymptom(@Valid @RequestBody ReportSymptomRequest request) { return intelligence.report(request); }
    @GetMapping("/symptoms") public List<Symptom> symptoms() { return intelligence.mySymptoms(); }
    @GetMapping("/trends") public List<Trend> trends() { return intelligence.myTrends(); }
    @GetMapping("/summaries") public List<DailySummary> summaries() { return intelligence.mySummaries(); }
    @PostMapping("/summaries/generate") public DailySummary generateSummary(@RequestParam(required=false) LocalDate date) { return intelligence.generateMySummary(date); }
    @GetMapping("/assistant/messages") public List<AssistantMessage> history() { return assistant.history(); }
    @PostMapping("/assistant/messages") public AssistantReply send(@Valid @RequestBody AssistantChatRequest request) { return assistant.send(request); }
    @GetMapping("/voice/status") public VoiceStatus voiceStatus() { return voice.status(); }
    @PostMapping(value="/assistant/voice", consumes="multipart/form-data") public VoiceReply voice(@RequestPart("audio") MultipartFile audio) { return voice.process(audio); }
    @GetMapping("/instructions") public List<CareInstruction> instructions() { return instructions.myInstructions(); }
    @PostMapping("/instructions/{id}/complete") public CareInstruction complete(@PathVariable Long id) { return instructions.complete(id); }
}

package com.astrohealth.ai.longitudinal.controller;
import com.astrohealth.ai.longitudinal.dto.AssistantChatRequest;
import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.*;
import com.astrohealth.ai.longitudinal.dto.ReportSymptomRequest;
import com.astrohealth.ai.longitudinal.service.CareInstructionService;
import com.astrohealth.ai.longitudinal.service.LocalHealthAssistantService;
import com.astrohealth.ai.longitudinal.service.LongitudinalIntelligenceService;
import com.astrohealth.ai.voice.VoiceAssistantReply;
import com.astrohealth.ai.voice.VoiceAssistantService;
import com.astrohealth.ai.voice.VoiceRuntimeStatus;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;
@RestController @RequestMapping("/api/v1/astronauts/me/ai") @RequiredArgsConstructor
public class AstronautAIController {
    private final LongitudinalIntelligenceService intelligence;
    private final LocalHealthAssistantService assistant;
    private final CareInstructionService instructions;
    private final VoiceAssistantService voiceAssistant;
    @PostMapping("/symptoms") public Symptom reportSymptom(@Valid @RequestBody ReportSymptomRequest request) { return intelligence.report(request); }
    @GetMapping("/symptoms") public List<Symptom> symptoms() { return intelligence.mySymptoms(); }
    @GetMapping("/trends") public List<Trend> trends() { return intelligence.myTrends(); }
    @GetMapping("/summaries") public List<DailySummary> summaries() { return intelligence.mySummaries(); }
    @PostMapping("/summaries/generate") public DailySummary generateSummary(@RequestParam(required=false) LocalDate date) { return intelligence.generateMySummary(date); }
    @GetMapping("/assistant/messages") public List<AssistantMessage> history() { return assistant.history(); }
    @PostMapping("/assistant/messages") public AssistantReply send(@Valid @RequestBody AssistantChatRequest request) { return assistant.send(request); }
    @GetMapping("/voice/status") public VoiceRuntimeStatus voiceStatus() { return voiceAssistant.status(); }
    @PostMapping(value = "/assistant/voice", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public VoiceAssistantReply sendVoice(@RequestParam("audio") MultipartFile audio) { return voiceAssistant.respond(audio); }
    @GetMapping("/instructions") public List<CareInstruction> instructions() { return instructions.myInstructions(); }
    @PostMapping("/instructions/{id}/complete") public CareInstruction complete(@PathVariable Long id) { return instructions.complete(id); }
}

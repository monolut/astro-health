package com.astrohealth.ai.longitudinal.controller;
import com.astrohealth.ai.longitudinal.dto.CreateCareInstructionRequest;
import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.*;
import com.astrohealth.ai.longitudinal.service.CareInstructionService;
import com.astrohealth.ai.longitudinal.service.LongitudinalIntelligenceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController @RequestMapping("/api/v1/doctors/me/ai") @RequiredArgsConstructor
public class DoctorAIController {
    private final LongitudinalIntelligenceService intelligence;
    private final CareInstructionService instructions;
    @GetMapping("/overview") public List<DoctorOverview> overview() { return intelligence.doctorOverview(); }
    @GetMapping("/astronauts/{astronautId}/symptoms") public List<Symptom> symptoms(@PathVariable Long astronautId) { return intelligence.doctorSymptoms(astronautId); }
    @GetMapping("/astronauts/{astronautId}/instructions") public List<CareInstruction> instructions(@PathVariable Long astronautId) { return instructions.listForAstronaut(astronautId); }
    @PostMapping("/astronauts/{astronautId}/instructions") public CareInstruction create(@PathVariable Long astronautId, @Valid @RequestBody CreateCareInstructionRequest request) { return instructions.create(astronautId, request); }
    @PostMapping("/instructions/{id}/confirm") public CareInstruction confirm(@PathVariable Long id) { return instructions.confirm(id); }
    @PostMapping("/instructions/{id}/cancel") public CareInstruction cancel(@PathVariable Long id) { return instructions.cancel(id); }
}

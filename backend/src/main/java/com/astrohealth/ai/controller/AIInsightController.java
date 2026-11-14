
package com.astrohealth.ai.controller;

import com.astrohealth.ai.dto.AIInsightResponse;
import com.astrohealth.ai.service.AIInsightService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/astronauts/me/metrics")
@RequiredArgsConstructor
@CrossOrigin("*")
public class AIInsightController {

    private final AIInsightService aiInsightService;

    @PostMapping("/{metricId}/ai-insight")
    public AIInsightResponse generateInsight(
            @PathVariable Long metricId
    ) {
        return aiInsightService.generateInsight(metricId);
    }
}


package com.astrohealth.ai.dto;

import java.util.List;

public record AIInsightContent(
        String what_it_measures,
        String observation,
        String interpretation,
        List<String> context_needed,
        String limitations
) {
}

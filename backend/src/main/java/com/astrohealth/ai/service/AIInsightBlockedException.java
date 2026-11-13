package com.astrohealth.ai.service;

public class AIInsightBlockedException extends RuntimeException {
    public AIInsightBlockedException() {
        super("AI interpretation is unavailable because this measurement has an active critical medical alert.");
    }
}

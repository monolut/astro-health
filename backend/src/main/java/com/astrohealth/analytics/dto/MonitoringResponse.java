package com.astrohealth.analytics.dto;
import java.time.Instant;
import java.util.List;
public record MonitoringResponse(String crewId, Instant generatedAt, List<MonitoringAstronaut> astronauts) {}

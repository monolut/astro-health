package com.astrohealth.ai.longitudinal.dto;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.math.BigDecimal;
public final class LongitudinalResponses {
    private LongitudinalResponses() {}
    public record Symptom(Long id, String symptomKey, String description, String duration, Integer severity, Instant reportedAt, String trend, int matchingReportsIn7Days, String evidence) {}
    public record AssistantMessage(Long id, String speaker, String content, String modelVersion, Instant createdAt) {}
    public record AssistantReply(AssistantMessage astronautMessage, AssistantMessage assistantMessage, String trendNotice) {}
    public record DailySummary(Long id, LocalDate date, String observedStatus, String summary, String evidenceJson, String ruleVersion, Instant generatedAt) {}
    public record CareInstruction(Long id, Long astronautId, String astronautName, UUID doctorId, Long sourceMessageId, String instruction, String frequency, LocalDate startDate, LocalDate endDate, String status, Instant createdAt, Instant confirmedAt) {}
    public record Trend(String symptomKey, String classification, int reportsIn7Days, Integer earliestSeverity, Integer latestSeverity, String evidence) {}
    public record MetricComparison(String metricType, String unit, String classification, int recentSampleCount, int baselineSampleCount, BigDecimal recentAverage, BigDecimal personalBaselineAverage, String evidence) {}
    public record DoctorOverview(Long astronautId, String astronautName, List<Symptom> recentSymptoms, List<Trend> trends, List<MetricComparison> measurementComparisons, List<DailySummary> summaries, List<CareInstruction> instructions) {}
}

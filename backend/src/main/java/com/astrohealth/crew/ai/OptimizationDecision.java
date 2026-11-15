package com.astrohealth.crew.ai;

import java.time.Instant;
import java.util.List;

public record OptimizationDecision(String status,String summary,String provider,List<TaskRecommendation> assignments,
                                   List<Long> postponedTasks,List<Long> unassignedTasks,List<String> crewWarnings,
                                   List<AstronautExplanation> astronautExplanations,List<String> validationResults,
                                   boolean requiresHumanApproval,Instant generatedAt) {
    public record AstronautExplanation(Long astronautId,String explanation,int workloadBeforeHours,int workloadAfterHours){}
}

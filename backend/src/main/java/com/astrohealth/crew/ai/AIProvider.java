package com.astrohealth.crew.ai;

public interface AIProvider {
    OptimizationDecision generateOptimization(CrewOptimizationContext context);
    String generateExplanation(CrewMemberContext member,TaskContext task,boolean assigned);
    String getProviderStatus();
}

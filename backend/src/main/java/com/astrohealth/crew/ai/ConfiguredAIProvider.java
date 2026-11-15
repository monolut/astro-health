package com.astrohealth.crew.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

@Component @Primary
public class ConfiguredAIProvider implements AIProvider {
    private final DemoAIProvider demo;
    private final String selected;
    public ConfiguredAIProvider(DemoAIProvider demo,@Value("${app.crew.ai-provider:demo}") String selected){this.demo=demo;this.selected=selected;}
    @Override public OptimizationDecision generateOptimization(CrewOptimizationContext context){OptimizationDecision output=demo.generateOptimization(context);return new OptimizationDecision(output.status(),output.summary(),getProviderStatus(),output.assignments(),output.postponedTasks(),output.unassignedTasks(),output.crewWarnings(),output.astronautExplanations(),output.validationResults(),output.requiresHumanApproval(),output.generatedAt());}
    @Override public String generateExplanation(CrewMemberContext member,TaskContext task,boolean assigned){return demo.generateExplanation(member,task,assigned);}
    @Override public String getProviderStatus(){return "demo".equalsIgnoreCase(selected)?demo.getProviderStatus():"AI Engine: "+selected.toUpperCase()+" provider unavailable · deterministic demo fallback active; no external LLM call was made";}
}

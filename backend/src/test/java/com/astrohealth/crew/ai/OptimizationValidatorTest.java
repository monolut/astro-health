package com.astrohealth.crew.ai;

import com.astrohealth.crew.CrewTaskPriority;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class OptimizationValidatorTest {
    private final OptimizationValidator validator=new OptimizationValidator();
    @Test void medicallyUnavailableAstronautRecommendationIsRejectedAndRecorded(){CrewMemberContext member=DemoAIProviderTest.member(1,Map.of("FATIGUE_LEVEL",DemoAIProviderTest.signal("2",true)),List.of(),false,0);TaskContext task=DemoAIProviderTest.task(5,CrewTaskPriority.NORMAL,2,null,null);OptimizationDecision raw=new OptimizationDecision("PROPOSAL_GENERATED","summary","test",List.of(new TaskRecommendation(5L,null,1L,"ASSIGNED","AI reason")),List.of(),List.of(),List.of(),List.of(),List.of(),true,Instant.now());OptimizationDecision safe=validator.validate(DemoAIProviderTest.context(member,List.of(task)),raw);assertEquals("REQUIRES_ATTENTION",safe.status());assertNull(safe.assignments().getFirst().recommendedAstronautId());assertTrue(safe.validationResults().getFirst().contains("restrictions"));}
    @Test void unverifiedQualificationIsRejectedByTheBackendValidator(){CrewMemberContext member=DemoAIProviderTest.member(1,Map.of("FATIGUE_LEVEL",DemoAIProviderTest.signal("2",true),"SLEEP_DURATION",DemoAIProviderTest.signal("7",true)),List.of(),true,0);TaskContext task=DemoAIProviderTest.task(5,CrewTaskPriority.CRITICAL,2,"EVA",null);OptimizationDecision raw=new OptimizationDecision("PROPOSAL_GENERATED","summary","test",List.of(new TaskRecommendation(5L,null,1L,"ASSIGNED","AI reason")),List.of(),List.of(),List.of(),List.of(),List.of(),true,Instant.now());OptimizationDecision safe=validator.validate(DemoAIProviderTest.context(member,List.of(task)),raw);assertEquals("REQUIRES_ATTENTION",safe.status());assertTrue(safe.validationResults().stream().anyMatch(x->x.contains("qualification")));}
    @Test void criticalTasksCannotBePostponed(){CrewMemberContext member=DemoAIProviderTest.member(1,Map.of(),List.of(),false,0);TaskContext task=DemoAIProviderTest.task(5,CrewTaskPriority.CRITICAL,2,null,null);OptimizationDecision raw=new OptimizationDecision("PROPOSAL_GENERATED","summary","test",List.of(new TaskRecommendation(5L,null,null,"POSTPONED","AI reason")),List.of(5L),List.of(),List.of(),List.of(),List.of(),true,Instant.now());OptimizationDecision safe=validator.validate(DemoAIProviderTest.context(member,List.of(task)),raw);assertTrue(safe.validationResults().stream().anyMatch(x->x.contains("Critical tasks")));}
}

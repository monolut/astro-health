package com.astrohealth.crew.ai;

import com.astrohealth.crew.CrewTaskPriority;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class DemoAIProviderTest {
    private final DemoAIProvider provider=new DemoAIProvider();
    @Test void missingFatigueDataDoesNotReceiveNewDuties(){CrewOptimizationContext context=context(member(1,Map.of(),List.of(),true,0),List.of(task(12,CrewTaskPriority.CRITICAL,1,"EVA",null)));OptimizationDecision decision=provider.generateOptimization(context);TaskRecommendation result=decision.assignments().getFirst();assertNull(result.recommendedAstronautId());assertTrue(decision.unassignedTasks().contains(12L));}
    @Test void highFatigueAndStaleDataAreExcluded(){CrewMemberContext tired=member(1,Map.of("FATIGUE_LEVEL",signal("4",true),"SLEEP_DURATION",signal("8",true)),List.of("EVA"),true,0);CrewOptimizationContext context=context(tired,List.of(task(12,CrewTaskPriority.CRITICAL,1,"EVA",null)));assertNull(provider.generateOptimization(context).assignments().getFirst().recommendedAstronautId());}
    @Test void realVerifiedQualificationAndFreshHealthDataDriveAssignment(){CrewMemberContext qualified=member(2,Map.of("FATIGUE_LEVEL",signal("2",true),"SLEEP_DURATION",signal("7",true),"STRESS_LEVEL",signal("2",true)),List.of("EVA"),true,0);CrewOptimizationContext context=context(qualified,List.of(task(12,CrewTaskPriority.CRITICAL,2,"EVA",null)));OptimizationDecision result=provider.generateOptimization(context);assertEquals(2L,result.assignments().getFirst().recommendedAstronautId());assertTrue(result.assignments().getFirst().reason().contains("verified EVA"));assertEquals("AI Engine: DEMO PROVIDER · deterministic, backend data based; no external LLM configured",provider.getProviderStatus());}
    @Test void existingWorkloadIsRebalancedWithinTheLimit(){CrewMemberContext loaded=member(1,Map.of("FATIGUE_LEVEL",signal("2",true)),List.of(),true,7);CrewMemberContext rested=member(2,Map.of("FATIGUE_LEVEL",signal("1",true)),List.of(),true,0);CrewOptimizationContext context=new CrewOptimizationContext("A",Instant.now(),null,null,null,List.of(loaded,rested),List.of(task(1,CrewTaskPriority.HIGH,5,null,1L),task(2,CrewTaskPriority.NORMAL,2,null,1L),task(3,CrewTaskPriority.LOW,2,null,null)),0);assertEquals(2L,provider.generateOptimization(context).assignments().stream().filter(r->r.taskId().equals(3L)).findFirst().orElseThrow().recommendedAstronautId());}

    static CrewMemberContext member(long id,Map<String,HealthSignal> health,List<String> qualifications,boolean available,int workload){return new CrewMemberContext(id,"Crew "+id,available,List.of(),qualifications,health,workload,List.of(),health.size()<2?List.of("some health data missing"):List.of());}
    static HealthSignal signal(String value,boolean fresh){return new HealthSignal(new BigDecimal(value),"score",Instant.now().minusSeconds(60),fresh,new BigDecimal(value),new BigDecimal(value),3);}
    static TaskContext task(long id,CrewTaskPriority priority,int hours,String qualification,Long assignee){return new TaskContext(id,"Task "+id,"Operational duty",priority,hours,qualification,assignee,"ACTIVE",null,true,true,List.of());}
    static CrewOptimizationContext context(CrewMemberContext member,List<TaskContext> tasks){return new CrewOptimizationContext("A",Instant.now(),null,null,null,List.of(member),tasks,0);}
}

package com.astrohealth.crew.ai;

import com.astrohealth.crew.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.util.stream.Collectors;

@Service @RequiredArgsConstructor
public class CrewOptimizationService {
    private final AIContextBuilder contextBuilder;
    private final AIProvider provider;
    private final OptimizationValidator validator;
    private final CrewScheduleRepository schedules;
    private final ObjectMapper mapper;

    @Transactional public CrewSchedule generate(String crewId){
        CrewOptimizationContext context=contextBuilder.build(crewId);
        OptimizationDecision proposal=provider.generateOptimization(context);
        OptimizationDecision safe=validator.validate(context,proposal);
        Map<Long,List<Long>> assignments=safe.assignments().stream().collect(Collectors.toMap(TaskRecommendation::taskId,r->r.recommendedAstronautId()==null?List.of():List.of(r.recommendedAstronautId()),(first,ignored)->first,LinkedHashMap::new));
        String explanation=safe.summary()+ (safe.validationResults().isEmpty()?"":" "+String.join(" ",safe.validationResults()));
        try{return schedules.save(CrewSchedule.builder().crewId(crewId).status(CrewScheduleStatus.PROPOSED).assignmentsJson(mapper.writeValueAsString(assignments)).optimizationJson(mapper.writeValueAsString(safe)).explanation(explanation).generatedAt(safe.generatedAt()).build());}
        catch(Exception e){throw new IllegalStateException("Could not persist the validated optimization proposal",e);}
    }
    public OptimizationDecision decision(CrewSchedule schedule){try{return mapper.readValue(schedule.getOptimizationJson(),OptimizationDecision.class);}catch(Exception e){throw new IllegalStateException("Stored optimization decision could not be read",e);}}
    public OptimizationDecision revalidate(CrewSchedule schedule){return validator.validate(contextBuilder.build(schedule.getCrewId()),decision(schedule));}
    public Map<String,Object> contextSummary(String crewId,boolean medicalAccess){CrewOptimizationContext context=contextBuilder.build(crewId);List<Map<String,Object>> members=context.crew().stream().map(m->{Map<String,Object> row=new LinkedHashMap<>();row.put("astronautId",m.astronautId());row.put("name",m.displayName());row.put("available",m.operationallyAvailable());row.put("workloadHours",m.currentWorkloadHours());row.put("qualifications",m.verifiedQualifications());row.put("dataGaps",m.dataGaps());Map<String,Object> signals=new LinkedHashMap<>();for(var entry:m.health().entrySet()){HealthSignal s=entry.getValue();Map<String,Object> detail=new LinkedHashMap<>();detail.put("latest",s.latestValue());detail.put("unit",s.unit());detail.put("measuredAt",s.measuredAt());detail.put("fresh",s.fresh());detail.put("sevenDayAverage",s.sevenDayAverage());detail.put("baselineAverage",s.baselineAverage());detail.put("sampleCount",s.sampleCount());if(medicalAccess)signals.put(entry.getKey(),detail);else if(Set.of("FATIGUE_LEVEL","SLEEP_DURATION","SLEEP_QUALITY","STRESS_LEVEL").contains(entry.getKey())){detail.remove("sevenDayAverage");detail.remove("baselineAverage");detail.remove("sampleCount");signals.put(entry.getKey(),detail);}}row.put("healthSignals",signals);row.put("restrictions",m.operationalRestrictions());return row;}).toList();Map<String,Object> result=new LinkedHashMap<>();result.put("crewId",crewId);result.put("preparedAt",context.preparedAt());result.put("missionName",context.missionName());result.put("missionDay",context.missionDay());result.put("missionPhase",context.missionPhase());result.put("unavailableCrewMembers",context.unavailableCrewMembers());result.put("crew",members);result.put("tasks",context.tasks());result.put("providerStatus",provider.getProviderStatus());return result;}
    public Map<Long,List<Long>> assignments(CrewSchedule schedule){try{return mapper.readValue(schedule.getAssignmentsJson(),new TypeReference<>(){});}catch(Exception e){throw new IllegalStateException("Stored schedule assignments could not be read",e);}}
    public String providerStatus(){return provider.getProviderStatus();}
}

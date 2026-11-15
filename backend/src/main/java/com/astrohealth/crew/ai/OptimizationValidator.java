package com.astrohealth.crew.ai;

import com.astrohealth.crew.CrewTaskPriority;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Component
public class OptimizationValidator {
    private static final int MAX_DAILY_HOURS=8;
    public OptimizationDecision validate(CrewOptimizationContext context,OptimizationDecision proposed){
        Map<Long,CrewMemberContext> members=context.crew().stream().collect(Collectors.toMap(CrewMemberContext::astronautId,m->m));
        Map<Long,TaskContext> tasks=context.tasks().stream().collect(Collectors.toMap(TaskContext::taskId,t->t));
        Map<Long,Integer> loads=new HashMap<>();List<TaskRecommendation> accepted=new ArrayList<>();List<Long> unassigned=new ArrayList<>(proposed.unassignedTasks());List<Long> postponed=new ArrayList<>(proposed.postponedTasks());List<String> results=new ArrayList<>();Set<Long> visited=new HashSet<>();
        for(TaskRecommendation recommendation:proposed.assignments()){
            TaskContext task=tasks.get(recommendation.taskId());String error=null;
            if(task==null)error="Task id is not in the prepared crew context.";
            else if(!visited.add(task.taskId()))error="Duplicate task recommendation was rejected.";
            else if(!"ACTIVE".equals(task.status()))error="Only active tasks may be changed by a proposal.";
            else if(recommendation.recommendedAstronautId()!=null){CrewMemberContext person=members.get(recommendation.recommendedAstronautId());
                if(person==null)error="Astronaut id is not in the authorized crew context.";
                else if(!person.operationallyAvailable())error="Medical or operational restrictions prohibit this assignment.";
                else if(!task.reassignmentPermitted()&&!Objects.equals(task.previousAstronautId(),person.astronautId()))error="Task may not be reassigned.";
                else if(!hasFreshLowFatigue(person))error="Fresh low-fatigue health information is required.";
                else if(task.priority()==CrewTaskPriority.CRITICAL&&!hasFreshSleep(person))error="Fresh sleep information is required for a critical task.";
                else if(task.requiredQualification()!=null&&!task.requiredQualification().isBlank()&&person.verifiedQualifications().stream().noneMatch(q->q.equalsIgnoreCase(task.requiredQualification())))error="Current verified task qualification is missing.";
                else if(!task.dependencies().isEmpty()&&context.tasks().stream().filter(t->task.dependencies().contains(t.taskId())).anyMatch(t->!"COMPLETED".equals(t.status())))error="Task dependencies are not complete.";
                else if(loads.getOrDefault(person.astronautId(),0)+task.estimatedHours()>MAX_DAILY_HOURS)error="Recommended workload exceeds the eight hour limit.";
                else if(!Set.of("ASSIGNED","UNCHANGED").contains(recommendation.disposition()))error="An assignment has an invalid disposition.";
                if(error==null){loads.merge(person.astronautId(),task.estimatedHours(),Integer::sum);accepted.add(recommendation);continue;}
            }else if("POSTPONED".equals(recommendation.disposition())){
                if(!task.postponementPermitted())error="Task does not permit postponement.";
                else if(task.priority()==CrewTaskPriority.CRITICAL)error="Critical tasks cannot be postponed by the optimizer.";
                else {accepted.add(recommendation);postponed.add(task.taskId());continue;}
            }else if("UNASSIGNED".equals(recommendation.disposition())){
                if(task.priority()==CrewTaskPriority.CRITICAL)error="Critical task cannot be silently left unassigned.";
                else {accepted.add(recommendation);unassigned.add(task.taskId());continue;}
            }else error="Recommendation must specify an astronaut or a valid disposition.";
            results.add("Rejected task "+recommendation.taskId()+": "+error);
            if(task!=null){unassigned.add(task.taskId());accepted.add(new TaskRecommendation(task.taskId(),task.previousAstronautId(),null,"REJECTED",error));}
        }
        List<TaskRecommendation> missing=tasks.values().stream().filter(t->"ACTIVE".equals(t.status())&&!visited.contains(t.taskId())).map(t->{unassigned.add(t.taskId());return new TaskRecommendation(t.taskId(),t.previousAstronautId(),null,"REJECTED","AI provider omitted this active task; it requires operator attention.");}).toList();accepted.addAll(missing);if(!missing.isEmpty())results.add("Provider omitted "+missing.size()+" active task(s); they remain unchanged and require attention.");
        List<OptimizationDecision.AstronautExplanation> explanations=context.crew().stream().map(member->{int after=loads.getOrDefault(member.astronautId(),0);int before=member.currentWorkloadHours();String text=after>before?"Your validated proposed workload rises by "+(after-before)+" hours after considering available health data and qualifications.":after<before?"Your validated proposed workload falls by "+(before-after)+" hours because duties were moved or postponed under current safety constraints.":"Your validated proposed workload remains at "+after+" hours after reviewing availability and task constraints.";return new OptimizationDecision.AstronautExplanation(member.astronautId(),text,before,after);}).toList();
        List<String> uniqueResults=results.stream().distinct().toList();return new OptimizationDecision(uniqueResults.isEmpty()?proposed.status():"REQUIRES_ATTENTION",proposed.summary(),proposed.provider(),accepted,postponed.stream().distinct().toList(),unassigned.stream().distinct().toList(),proposed.crewWarnings(),explanations,uniqueResults,true,proposed.generatedAt());
    }
    private boolean hasFreshLowFatigue(CrewMemberContext person){HealthSignal signal=person.health().get("FATIGUE_LEVEL");return signal!=null&&signal.fresh()&&signal.latestValue()!=null&&signal.latestValue().compareTo(BigDecimal.valueOf(4))<0;}
    private boolean hasFreshSleep(CrewMemberContext person){HealthSignal signal=person.health().get("SLEEP_DURATION");return signal!=null&&signal.fresh()&&signal.latestValue()!=null;}
}

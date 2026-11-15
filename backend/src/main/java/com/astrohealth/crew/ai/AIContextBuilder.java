package com.astrohealth.crew.ai;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.crew.*;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.time.Duration;
import java.time.Instant;
import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Component @RequiredArgsConstructor
public class AIContextBuilder {
    private static final List<MetricType> SIGNAL_TYPES=List.of(MetricType.HEART_RATE,MetricType.RESTING_HEART_RATE,MetricType.SLEEP_DURATION,MetricType.SLEEP_QUALITY,MetricType.STRESS_LEVEL,MetricType.FATIGUE_LEVEL);
    private final UserRepository users;
    private final CrewTaskRepository tasks;
    private final CrewMedicalEventRepository events;
    private final AstronautQualificationRepository qualifications;
    private final HealthMetricRepository metrics;
    private final ObjectMapper mapper;

    public CrewOptimizationContext build(String crewId){
        Instant now=Instant.now(),weekAgo=now.minus(Duration.ofDays(7)),monthAgo=now.minus(Duration.ofDays(30));
        List<User> roster=users.findAllByCrewIdAndRoleAndAstronautIsNotNull(crewId,UserRole.ASTRONAUT);
        List<Long> ids=roster.stream().map(u->u.getAstronaut().getId()).toList();
        List<MedicalEvent> activeEvents=events.findAllByAstronaut_IdInOrderByCreatedAtDesc(ids).stream().filter(e->e.getStatus()!=MedicalEventStatus.RESOLVED).toList();
        Map<Long,List<MedicalEvent>> eventsByAstronaut=activeEvents.stream().collect(Collectors.groupingBy(e->e.getAstronaut().getId()));
        Map<Long,List<AstronautQualification>> qualificationsByAstronaut=qualifications.findAllByAstronaut_IdIn(ids).stream().filter(AstronautQualification::isVerified).filter(q->q.getExpiresAt()==null||q.getExpiresAt().isAfter(now)).collect(Collectors.groupingBy(q->q.getAstronaut().getId()));
        List<CrewTask> crewTasks=tasks.findAllByCrewIdOrderByIdAsc(crewId);
        Map<Long,List<CrewTask>> tasksByAstronaut=crewTasks.stream().filter(t->t.getAssignedAstronaut()!=null&&"ACTIVE".equals(t.getStatus())).collect(Collectors.groupingBy(t->t.getAssignedAstronaut().getId()));
        List<CrewMemberContext> crew=roster.stream().map(user->{Long id=user.getAstronaut().getId();List<HealthMetric> history=metrics.findAllByAstronautIdOrderByMeasuredAtDesc(id);Map<String,HealthSignal> signals=new LinkedHashMap<>();List<String> gaps=new ArrayList<>();
            for(MetricType type:SIGNAL_TYPES){List<HealthMetric> same=history.stream().filter(m->m.getMetricType()==type).toList();if(same.isEmpty()){signals.put(type.name(),HealthSignal.missing());gaps.add(type.name()+" unavailable");continue;}HealthMetric latest=same.getFirst();List<HealthMetric> recent=same.stream().filter(m->!m.getMeasuredAt().isBefore(weekAgo)).toList();List<HealthMetric> baseline=same.stream().filter(m->!m.getMeasuredAt().isBefore(monthAgo)).toList();signals.put(type.name(),new HealthSignal(latest.getValue(),latest.getUnit(),latest.getMeasuredAt(),Duration.between(latest.getMeasuredAt(),now).compareTo(Duration.ofHours(24))<=0,average(recent),average(baseline),recent.size()));if(Duration.between(latest.getMeasuredAt(),now).compareTo(Duration.ofHours(24))>0)gaps.add(type.name()+" stale");}
            List<MedicalEvent> personEvents=eventsByAstronaut.getOrDefault(id,List.of());List<String> restrictions=personEvents.stream().map(MedicalEvent::getOperationalRestrictions).filter(Objects::nonNull).filter(s->!s.isBlank()).distinct().toList();List<CrewTask> assigned=tasksByAstronaut.getOrDefault(id,List.of());return new CrewMemberContext(id,user.getAstronaut().getFullName(),personEvents.isEmpty(),restrictions,qualificationsByAstronaut.getOrDefault(id,List.of()).stream().map(AstronautQualification::getQualification).distinct().toList(),signals,assigned.stream().mapToInt(CrewTask::getEstimatedHours).sum(),assigned.stream().map(CrewTask::getId).toList(),gaps);
        }).toList();
        List<TaskContext> taskContexts=crewTasks.stream().map(t->new TaskContext(t.getId(),t.getTitle(),t.getDescription(),t.getPriority(),t.getEstimatedHours(),t.getRequiredQualification(),t.getAssignedAstronaut()==null?null:t.getAssignedAstronaut().getId(),t.getStatus(),t.getDeadlineAt(),t.isReassignmentPermitted(),t.isPostponementPermitted(),dependencies(t.getDependenciesJson()))).toList();
        String mission=roster.stream().map(u->u.getAstronaut().getMissionName()).filter(Objects::nonNull).findFirst().orElse(null);
        return new CrewOptimizationContext(crewId,now,mission,null,null,crew,taskContexts,(int)crew.stream().filter(m->!m.operationallyAvailable()).count());
    }
    private BigDecimal average(List<HealthMetric> values){if(values.isEmpty())return null;return BigDecimal.valueOf(values.stream().map(HealthMetric::getValue).mapToDouble(BigDecimal::doubleValue).average().orElseThrow()).setScale(2,java.math.RoundingMode.HALF_UP);}
    private List<Long> dependencies(String json){try{return mapper.readValue(json,new TypeReference<>(){});}catch(Exception ignored){return List.of();}}
}

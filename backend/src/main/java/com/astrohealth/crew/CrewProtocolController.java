package com.astrohealth.crew;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.List;

@RestController @RequestMapping("/api/v1/crew") @RequiredArgsConstructor
public class CrewProtocolController {
    private final CrewProtocolService service;
    @GetMapping("/operational-overview") public Map<String,Object> overview(){return service.overview();}
    @GetMapping("/ai/provider-status") public Map<String,Object> providerStatus(){return service.providerStatus();}
    @GetMapping("/ai/context-summary") public Map<String,Object> contextSummary(){return service.optimizationContextSummary();}
    @PostMapping("/medical-events") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> createEvent(@Valid @RequestBody EventRequest request){return service.createEvent(request.map());}
    @PatchMapping("/medical-events/{id}/resolve") public Map<String,Object> resolve(@PathVariable Long id){return service.resolveEvent(id);}
    @PatchMapping("/medical-events/{id}") public Map<String,Object> updateEvent(@PathVariable Long id,@Valid @RequestBody EventUpdateRequest request){return service.updateEvent(id,request.map());}
    @PostMapping("/tasks") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> createTask(@Valid @RequestBody TaskRequest request){return service.createTask(request.map());}
    @PatchMapping("/tasks/{id}") public Map<String,Object> updateTask(@PathVariable Long id,@Valid @RequestBody TaskUpdateRequest request){return service.updateTask(id,request.map());}
    @PatchMapping("/tasks/{id}/assign") public Map<String,Object> assignTask(@PathVariable Long id,@Valid @RequestBody AssignmentRequest request){return service.assignTask(id,request.astronautId());}
    @PostMapping("/astronauts/{id}/qualifications") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> addQualification(@PathVariable Long id,@Valid @RequestBody QualificationRequest request){return service.createQualification(id,request.map());}
    @PostMapping("/optimization/generate") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> generate(){return service.generate();}
    @GetMapping("/alerts") public Object alerts(){return service.crewAlerts();}
    @PatchMapping("/alerts/{id}/acknowledge") public Map<String,Object> acknowledgeAlert(@PathVariable Long id){return service.acknowledgeAlert(id);}
    @GetMapping("/schedules") public Object schedules(){return service.schedules();}
    @PostMapping("/schedules/{id}/approve") public Map<String,Object> approve(@PathVariable Long id){return service.review(id,true);}
    @PostMapping("/schedules/{id}/reject") public Map<String,Object> reject(@PathVariable Long id){return service.review(id,false);}
    public record EventRequest(@NotNull Long astronautId,@NotNull MedicalEventReason reason,@NotBlank @Pattern(regexp="LOW|MODERATE|HIGH|CRITICAL") String severity,@NotNull java.time.Instant startsAt,java.time.Instant expectedRecoveryAt,@Size(max=1000) String operationalRestrictions,@Size(max=2000) String medicalNotes,MedicalEventStatus status){Map<String,Object> map(){return Map.ofEntries(Map.entry("astronautId",astronautId),Map.entry("reason",reason),Map.entry("severity",severity),Map.entry("startsAt",startsAt.toString()),Map.entry("expectedRecoveryAt",expectedRecoveryAt==null?"":expectedRecoveryAt.toString()),Map.entry("operationalRestrictions",operationalRestrictions==null?"":operationalRestrictions),Map.entry("medicalNotes",medicalNotes==null?"":medicalNotes),Map.entry("status",status==null?MedicalEventStatus.ACTIVE:status));}}
    public record TaskRequest(@NotBlank @Size(max=180) String title,@Size(max=1000) String description,CrewTaskPriority priority,@Size(max=100) String requiredQualification,Long astronautId,@NotNull @Min(1) @Max(24) Integer estimatedHours,java.time.Instant deadlineAt,Boolean reassignmentPermitted,Boolean postponementPermitted,List<Long> dependencies){Map<String,Object> map(){Map<String,Object> value=new java.util.HashMap<>();value.put("title",title);value.put("description",description==null?"":description);value.put("priority",priority==null?CrewTaskPriority.NORMAL:priority);value.put("requiredQualification",requiredQualification==null?"":requiredQualification);value.put("estimatedHours",estimatedHours);value.put("astronautId",astronautId==null?"":astronautId);value.put("deadlineAt",deadlineAt==null?"":deadlineAt.toString());value.put("reassignmentPermitted",reassignmentPermitted==null?true:reassignmentPermitted);value.put("postponementPermitted",postponementPermitted==null?true:postponementPermitted);value.put("dependencies",dependencies==null?List.of():dependencies);return value;}}
    public record QualificationRequest(@NotBlank @Size(max=100) String qualification,java.time.Instant expiresAt){Map<String,Object> map(){return Map.of("qualification",qualification,"expiresAt",expiresAt==null?"":expiresAt.toString());}}
    public record TaskUpdateRequest(@Size(max=180) String title,@Size(max=1000) String description,CrewTaskPriority priority,@Size(max=100) String requiredQualification,@Pattern(regexp="ACTIVE|COMPLETED|POSTPONED") String status,java.time.Instant deadlineAt,Boolean reassignmentPermitted,Boolean postponementPermitted,List<Long> dependencies){Map<String,Object> map(){Map<String,Object> values=new java.util.HashMap<>();if(title!=null)values.put("title",title);if(description!=null)values.put("description",description);if(priority!=null)values.put("priority",priority);if(requiredQualification!=null)values.put("requiredQualification",requiredQualification);if(status!=null)values.put("status",status);if(deadlineAt!=null)values.put("deadlineAt",deadlineAt.toString());if(reassignmentPermitted!=null)values.put("reassignmentPermitted",reassignmentPermitted);if(postponementPermitted!=null)values.put("postponementPermitted",postponementPermitted);if(dependencies!=null)values.put("dependencies",dependencies);return values;}}
    public record AssignmentRequest(@NotNull Long astronautId) {}
    public record EventUpdateRequest(MedicalEventStatus status,@Pattern(regexp="LOW|MODERATE|HIGH|CRITICAL") String severity,@Size(max=1000) String operationalRestrictions,@Size(max=2000) String medicalNotes,java.time.Instant expectedRecoveryAt){Map<String,Object> map(){Map<String,Object> values=new java.util.HashMap<>();if(status!=null)values.put("status",status);if(severity!=null)values.put("severity",severity);if(operationalRestrictions!=null)values.put("operationalRestrictions",operationalRestrictions);if(medicalNotes!=null)values.put("medicalNotes",medicalNotes);if(expectedRecoveryAt!=null)values.put("expectedRecoveryAt",expectedRecoveryAt.toString());return values;}}
}

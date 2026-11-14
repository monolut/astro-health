package com.astrohealth.ai.longitudinal.service;

import com.astrohealth.ai.longitudinal.dto.CreateCareInstructionRequest;
import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.CareInstruction;
import com.astrohealth.ai.longitudinal.entity.CareInstruction.Status;
import com.astrohealth.ai.longitudinal.repository.CareInstructionRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.chat.entity.ChatMessage;
import com.astrohealth.chat.repository.ChatMessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.List;

@Service @RequiredArgsConstructor
public class CareInstructionService {
    private final CareInstructionRepository instructions;
    private final UserRepository users;
    private final ChatMessageRepository messages;

    @Transactional
    public CareInstruction create(Long astronautId, CreateCareInstructionRequest request) {
        User doctor = doctor();
        User astronautUser = users.findByAstronaut_IdAndRole(astronautId, UserRole.ASTRONAUT).filter(a -> doctor.getCrewId()!=null && doctor.getCrewId().equals(a.getCrewId())).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Astronaut not found"));
        if (request.startDate()!=null && request.endDate()!=null && request.endDate().isBefore(request.startDate())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"endDate must not be before startDate");
        ChatMessage source = null;
        if (request.sourceMessageId()!=null) source = messages.findById(request.sourceMessageId()).filter(m -> m.getSender().getId().equals(doctor.getId()) && m.getConversation().getAstronaut().getId().equals(astronautId)).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,"Source must be a doctor-authored message in this astronaut's conversation"));
        var row = instructions.save(com.astrohealth.ai.longitudinal.entity.CareInstruction.builder().astronaut(astronautUser.getAstronaut()).doctor(doctor).sourceMessage(source).instructionText(request.instruction().trim()).frequencyText(request.frequency()).startDate(request.startDate()).endDate(request.endDate()).status(Status.PENDING_CONFIRMATION).build());
        return dto(row);
    }
    @Transactional(readOnly=true) public List<CareInstruction> listForAstronaut(Long astronautId) { doctor(); requireCrew(astronautId); return instructions.findAllByAstronaut_IdOrderByCreatedAtDesc(astronautId).stream().map(this::dto).toList(); }
    @Transactional public CareInstruction confirm(Long id) { User doctor=doctor(); var row=instructions.findById(id).filter(i -> i.getDoctor().getId().equals(doctor.getId())).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Instruction not found")); if(row.getStatus()!=Status.PENDING_CONFIRMATION) throw new ResponseStatusException(HttpStatus.CONFLICT,"Only pending instructions can be confirmed"); row.setStatus(Status.ACTIVE); row.setConfirmedAt(Instant.now()); return dto(row); }
    @Transactional public CareInstruction cancel(Long id) { User doctor=doctor(); var row=instructions.findById(id).filter(i -> i.getDoctor().getId().equals(doctor.getId())).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Instruction not found")); row.setStatus(Status.CANCELLED); return dto(row); }
    @Transactional(readOnly=true) public List<CareInstruction> myInstructions() { User astronaut=currentUser(); if(astronaut.getRole()!=UserRole.ASTRONAUT || astronaut.getAstronaut()==null) throw new AccessDeniedException("Astronaut account required"); return instructions.findAllByAstronaut_IdOrderByCreatedAtDesc(astronaut.getAstronaut().getId()).stream().map(this::dto).toList(); }
    @Transactional public CareInstruction complete(Long id) { User astronaut=currentUser(); if(astronaut.getRole()!=UserRole.ASTRONAUT || astronaut.getAstronaut()==null) throw new AccessDeniedException("Astronaut account required"); var row=instructions.findById(id).filter(i -> i.getAstronaut().getId().equals(astronaut.getAstronaut().getId())).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Instruction not found")); if(row.getStatus()!=Status.ACTIVE) throw new ResponseStatusException(HttpStatus.CONFLICT,"Only active instructions can be marked complete"); row.setStatus(Status.COMPLETED); return dto(row); }
    private void requireCrew(Long id) { User doctor=doctor(); users.findByAstronaut_IdAndRole(id,UserRole.ASTRONAUT).filter(a -> doctor.getCrewId()!=null && doctor.getCrewId().equals(a.getCrewId())).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Astronaut not found")); }
    private User doctor() { User u=currentUser(); if(u.getRole()!=UserRole.DOCTOR) throw new AccessDeniedException("Doctor account required"); return u; }
    private User currentUser() { Authentication a=SecurityContextHolder.getContext().getAuthentication(); if(a==null || !(a.getPrincipal() instanceof User u)) throw new AccessDeniedException("Authentication required"); return u; }
    private CareInstruction dto(com.astrohealth.ai.longitudinal.entity.CareInstruction i) { return new CareInstruction(i.getId(),i.getAstronaut().getId(),i.getAstronaut().getFullName(),i.getDoctor().getId(),i.getSourceMessage()==null?null:i.getSourceMessage().getId(),i.getInstructionText(),i.getFrequencyText(),i.getStartDate(),i.getEndDate(),i.getStatus().name(),i.getCreatedAt(),i.getConfirmedAt()); }
}

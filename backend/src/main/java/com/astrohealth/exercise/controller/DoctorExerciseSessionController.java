package com.astrohealth.exercise.controller;

import com.astrohealth.exercise.dto.ExerciseSessionResponse;
import com.astrohealth.exercise.service.ExerciseSessionService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.List;

@RestController @RequestMapping("/api/v1/doctors/me/astronauts/{astronautId}/exercise-sessions") @RequiredArgsConstructor
public class DoctorExerciseSessionController {
    private final ExerciseSessionService service;
    @GetMapping
    public List<ExerciseSessionResponse> history(@PathVariable Long astronautId,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return service.forAstronaut(astronautId, from, to);
    }
}

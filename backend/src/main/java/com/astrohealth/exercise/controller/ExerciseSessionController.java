package com.astrohealth.exercise.controller;

import com.astrohealth.exercise.dto.CreateExerciseSessionRequest;
import com.astrohealth.exercise.dto.ExerciseSessionResponse;
import com.astrohealth.exercise.dto.ExerciseStatisticsResponse;
import com.astrohealth.exercise.service.ExerciseSessionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts/me/exercise-sessions")
@RequiredArgsConstructor
public class ExerciseSessionController {

    private final ExerciseSessionService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ExerciseSessionResponse create(@Valid @RequestBody CreateExerciseSessionRequest request) {
        return service.create(request);
    }

    @GetMapping
    public List<ExerciseSessionResponse> history(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to
    ) {
        return service.getHistory(from, to);
    }

    @GetMapping("/statistics")
    public ExerciseStatisticsResponse statistics() {
        return service.getStatistics();
    }

    @GetMapping("/{id}")
    public ExerciseSessionResponse getOne(@PathVariable Long id) {
        return service.getSession(id);
    }
}

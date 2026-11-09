
package com.astrohealth.astronaut.controller;

import com.astrohealth.astronaut.dto.AstronautResponse;
import com.astrohealth.astronaut.service.AstronautService;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts")
@RequiredArgsConstructor
@CrossOrigin("*")
public class AstronautController {

    private final AstronautService astronautService;

    @GetMapping("/{id}")
    public AstronautResponse getAstronaut(@PathVariable Long id) {
        return astronautService.getAstronautById(id);
    }

    @GetMapping
    public List<AstronautResponse> getAllAstronauts() {
        return astronautService.getAllAstronauts();
    }
}

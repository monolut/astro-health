package com.astrohealth.crew;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController @RequestMapping("/api/v1/astronauts/me/crew-protocol") @RequiredArgsConstructor
public class AstronautCrewProtocolController {
    private final CrewProtocolService service;
    @GetMapping public Map<String,Object> view(){return service.astronautProtocol();}
    @PostMapping("/schedules/{id}/acknowledge") public Map<String,Object> acknowledge(@PathVariable Long id){return service.acknowledgeSchedule(id);}
}

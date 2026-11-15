package com.astrohealth.nasa.controller;

import com.astrohealth.nasa.dto.*;
import com.astrohealth.nasa.service.NasaIntegrationService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/nasa")
@RequiredArgsConstructor
public class NasaDataController {
    private final NasaIntegrationService service;

    @GetMapping("/events")
    public List<NasaDonkiEventResponse> events(@RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        if (from != null && to != null && from.isAfter(to)) throw new IllegalArgumentException("from must be before or equal to to.");
        return service.events(type, from, to);
    }

    @GetMapping("/events/{id}") public NasaDonkiEventResponse event(@PathVariable Long id) { return service.event(id); }

    @GetMapping("/studies")
    public List<NasaResearchStudyResponse> studies(@RequestParam(required = false) String q,
            @RequestParam(required = false) String category, @RequestParam(required = false) String mission,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        if (page < 0 || size < 1) throw new IllegalArgumentException("page must be non-negative and size must be positive.");
        return service.studies(q, category, mission, page, size);
    }

    @GetMapping("/references")
    public List<NasaReferenceTopicResponse> references() { return service.referenceTopics(); }

    @GetMapping("/studies/{accession}") public NasaResearchStudyResponse study(@PathVariable String accession) { return service.study(accession); }

    @GetMapping("/sync-status/{source}") public NasaSyncStatusResponse status(@PathVariable String source) {
        return service.syncStatus(source).orElse(new NasaSyncStatusResponse(source.toUpperCase(), "NEVER", null, null, 0, null));
    }
}

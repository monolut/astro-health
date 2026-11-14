package com.astrohealth.nasa.controller;

import com.astrohealth.nasa.dto.NasaSyncStatusResponse;
import com.astrohealth.nasa.service.NasaIntegrationService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/doctors/me/nasa/sync")
@RequiredArgsConstructor
public class NasaSyncController {
    private final NasaIntegrationService service;
    @PostMapping("/donki") public NasaSyncStatusResponse syncDonki() { return service.syncDonki(); }
    @PostMapping("/osdr") public NasaSyncStatusResponse syncOsdr() { return service.syncOsdr(); }
}

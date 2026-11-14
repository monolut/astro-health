
package com.astrohealth.doctor.controller;

import com.astrohealth.doctor.dto.DoctorAstronautResponse;
import com.astrohealth.doctor.service.DoctorCrewService;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/doctor/crew")
@RequiredArgsConstructor
@CrossOrigin("*")
public class DoctorCrewController {

    private final DoctorCrewService doctorCrewService;

    @GetMapping("/astronauts")
    public List<DoctorAstronautResponse> getCrewAstronauts() {
        return doctorCrewService.getCrewAstronauts();
    }
}

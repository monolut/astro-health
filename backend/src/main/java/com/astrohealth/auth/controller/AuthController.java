package com.astrohealth.auth.controller;

import com.astrohealth.auth.dto.AuthResponse;
import com.astrohealth.auth.dto.LoginRequest;
import com.astrohealth.auth.dto.RegisterAstronautRequest;
import com.astrohealth.auth.dto.RegisterDoctorRequest;
import com.astrohealth.auth.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@CrossOrigin("*")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping({"/register", "/register/astronaut"})
    public ResponseEntity<AuthResponse> registerAstronaut(
            @Valid @RequestBody RegisterAstronautRequest request
    ) {
        AuthResponse response = authService.registerAstronaut(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @PostMapping("/register/doctor")
    public ResponseEntity<AuthResponse> registerDoctor(
            @Valid @RequestBody RegisterDoctorRequest request
    ) {
        AuthResponse response = authService.registerDoctor(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request
    ) {
        return ResponseEntity.ok(authService.login(request));
    }
}
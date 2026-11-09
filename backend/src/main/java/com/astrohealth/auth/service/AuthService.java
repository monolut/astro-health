package com.astrohealth.auth.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.dto.AuthResponse;
import com.astrohealth.auth.dto.LoginRequest;
import com.astrohealth.auth.dto.RegisterAstronautRequest;
import com.astrohealth.auth.dto.RegisterDoctorRequest;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final AstronautRepository astronautRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            AstronautRepository astronautRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.astronautRepository = astronautRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse registerAstronaut(RegisterAstronautRequest request) {

        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email already exists"
            );
        }

        Astronaut astronaut = Astronaut.builder()
                .fullName(request.fullName().trim())
                .nationality(normalizeOptional(request.nationality()))
                .missionName(normalizeOptional(request.missionName()))
                .build();

        Astronaut savedAstronaut = astronautRepository.save(astronaut);

        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .role(UserRole.ASTRONAUT)
                .astronaut(savedAstronaut)
                .crewId(request.crewId().trim())
                .build();

        User savedUser = userRepository.save(user);

        String accessToken = jwtService.generateAccessToken(savedUser);

        return buildAuthResponse(savedUser, accessToken);
    }

    @Transactional
    public AuthResponse registerDoctor(RegisterDoctorRequest request) {

        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email already exists"
            );
        }

        User doctor = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .role(UserRole.DOCTOR)
                .astronaut(null)
                .crewId(request.crewId().trim())
                .build();

        User savedDoctor = userRepository.save(doctor);

        String accessToken = jwtService.generateAccessToken(savedDoctor);

        return buildAuthResponse(savedDoctor, accessToken);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {

        String email = normalizeEmail(request.email());

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            email,
                            request.password()
                    )
            );
        } catch (AuthenticationException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid email or password"
            );
        }

        User user = userRepository.findWithAstronautByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid email or password"
                ));

        String accessToken = jwtService.generateAccessToken(user);

        return buildAuthResponse(user, accessToken);
    }

    private AuthResponse buildAuthResponse(User user, String accessToken) {

        Long astronautId = user.getAstronaut() != null
                ? user.getAstronaut().getId()
                : null;

        return new AuthResponse(
                accessToken,
                "Bearer",
                jwtService.getAccessTokenTtl(),
                user.getId(),
                user.getEmail(),
                user.getRole(),
                astronautId,
                user.getCrewId()
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }
}
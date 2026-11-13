package com.astrohealth.auth.security;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.auth.service.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        try {
            Claims claims = jwtService.extractClaims(token);

            String subject = claims.getSubject();

            if (subject == null) {
                log.warn("JWT rejected: subject claim is missing");
                filterChain.doFilter(request, response);
                return;
            }

            UUID userId = UUID.fromString(subject);

            User user = userRepository.findWithAstronautById(userId)
                    .orElse(null);

            if (user == null) {
                log.warn("JWT rejected: subject does not match an existing user");
                filterChain.doFilter(request, response);
                return;
            }

            String mismatch = tokenMismatchReason(claims, user);
            if (mismatch != null) {
                log.warn("JWT rejected: token claim does not match current user data ({})", mismatch);
                filterChain.doFilter(request, response);
                return;
            }

            var authorities = List.of(
                    new SimpleGrantedAuthority("ROLE_" + user.getRole().name())
            );

            var authentication =
                    new UsernamePasswordAuthenticationToken(
                            user,
                            null,
                            authorities
                    );

            SecurityContextHolder.getContext()
                    .setAuthentication(authentication);

        } catch (JwtException exception) {
            log.warn("JWT rejected: token signature, format, or validity check failed");
            SecurityContextHolder.clearContext();
        } catch (IllegalArgumentException exception) {
            log.warn("JWT rejected: subject is not a valid user identifier");
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

    private String tokenMismatchReason(Claims claims, User user) {

        String tokenRole = claims.get("role", String.class);

        if (tokenRole == null ||
                !tokenRole.equals(user.getRole().name())) {
            return "role";
        }

        String tokenEmail = claims.get("email", String.class);

        if (tokenEmail == null ||
                !tokenEmail.equals(user.getEmail())) {
            return "email";
        }

        if (user.getAstronaut() != null) {
            Object tokenAstronautId = claims.get("astronautId");

            if (tokenAstronautId == null ||
                    !tokenAstronautId.toString()
                            .equals(user.getAstronaut().getId().toString())) {
                return "astronautId";
            }
        } else if (claims.get("astronautId") != null) {
            return "astronautId";
        }

        String tokenCrewId = claims.get("crewId", String.class);

        if (user.getCrewId() == null) {
            return tokenCrewId == null ? null : "crewId";
        }

        return user.getCrewId().equals(tokenCrewId) ? null : "crewId";
    }
}

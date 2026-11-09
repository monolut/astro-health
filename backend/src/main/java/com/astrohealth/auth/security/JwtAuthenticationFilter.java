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

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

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
                filterChain.doFilter(request, response);
                return;
            }

            UUID userId = UUID.fromString(subject);

            User user = userRepository.findWithAstronautById(userId)
                    .orElse(null);

            if (user == null || !isTokenConsistent(claims, user)) {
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

        } catch (JwtException | IllegalArgumentException exception) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

    private boolean isTokenConsistent(Claims claims, User user) {

        String tokenRole = claims.get("role", String.class);

        if (tokenRole == null ||
                !tokenRole.equals(user.getRole().name())) {
            return false;
        }

        String tokenEmail = claims.get("email", String.class);

        if (tokenEmail == null ||
                !tokenEmail.equals(user.getEmail())) {
            return false;
        }

        if (user.getAstronaut() != null) {
            Object tokenAstronautId = claims.get("astronautId");

            if (tokenAstronautId == null ||
                    !tokenAstronautId.toString()
                            .equals(user.getAstronaut().getId().toString())) {
                return false;
            }
        } else if (claims.get("astronautId") != null) {
            return false;
        }

        String tokenCrewId = claims.get("crewId", String.class);

        if (user.getCrewId() == null) {
            return tokenCrewId == null;
        }

        return user.getCrewId().equals(tokenCrewId);
    }
}
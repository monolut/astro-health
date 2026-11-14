
package com.astrohealth.config;

import com.astrohealth.auth.security.JwtAuthenticationFilter;
import jakarta.servlet.DispatcherType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.config.Customizer;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    private static final Logger log =
            LoggerFactory.getLogger(SecurityConfig.class);

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter
    ) throws Exception {

        return http
                .csrf(csrf -> csrf.disable())
                // Apply MVC @CrossOrigin rules before Spring Security evaluates
                // browser preflight requests that carry Authorization headers.
                .cors(Customizer.withDefaults())

                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())

                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )

                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()

                        .requestMatchers(
                                "/api/v1/auth/**",
                                "/actuator/health"
                        ).permitAll()

                        .requestMatchers("/api/v1/doctor/alerts/**")
                        .hasRole("DOCTOR")

                        .requestMatchers("/api/v1/doctors/me/**")
                        .hasRole("DOCTOR")

                        .requestMatchers("/api/v1/astronauts/me/**")
                        .hasRole("ASTRONAUT")

                        .anyRequest().authenticated()
                )

                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, exception) -> {
                            log.error(
                                    "Security authentication entry point: uri={}, exception={}",
                                    request.getRequestURI(),
                                    exception.getClass().getName(),
                                    exception
                            );
                            response.sendError(401, "Unauthorized");
                        })

                        .accessDeniedHandler((request, response, exception) -> {
                            log.error(
                                    "Security access denied handler: uri={}, exception={}",
                                    request.getRequestURI(),
                                    exception.getClass().getName(),
                                    exception
                            );
                            response.sendError(403, "Forbidden");
                        })
                )

                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                )

                .build();
    }

    @Bean
    public FilterRegistrationBean<JwtAuthenticationFilter>
    jwtFilterRegistration(JwtAuthenticationFilter filter) {

        FilterRegistrationBean<JwtAuthenticationFilter> registration =
                new FilterRegistrationBean<>(filter);

        registration.setEnabled(false);

        return registration;
    }
}

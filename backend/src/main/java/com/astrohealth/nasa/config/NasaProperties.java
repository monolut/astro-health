package com.astrohealth.nasa.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.nasa")
public record NasaProperties(String apiKey, String donkiBaseUrl, String osdrBaseUrl, boolean donkiEnabled, boolean osdrEnabled, long donkiInitialDelayMs, long donkiIntervalMs, long osdrInitialDelayMs, long osdrIntervalMs) {}

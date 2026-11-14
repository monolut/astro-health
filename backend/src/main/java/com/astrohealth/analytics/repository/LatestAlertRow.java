package com.astrohealth.analytics.repository;
import java.time.Instant;
public interface LatestAlertRow { Long getAstronautId(); Instant getLatestAlertAt(); }

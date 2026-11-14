package com.astrohealth.analytics.repository;

import com.astrohealth.metrics.enums.CheckInType;
import java.time.Instant;
import java.time.LocalDate;

public interface LatestCheckInRow {
    Long getAstronautId(); Long getCheckInId(); CheckInType getType();
    LocalDate getCheckInDate(); Instant getSubmittedAt();
}

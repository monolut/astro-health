package com.astrohealth.analytics.dto;

import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.enums.AlertType;

public record TimelineAlert(AlertType type, AlertSeverity severity, AlertStatus status,
        String title, String description) {}

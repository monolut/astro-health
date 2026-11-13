package com.astrohealth.alerts.event;

import com.astrohealth.alerts.dto.MedicalAlertResponse;

public record AlertNotificationEvent(
        String crewId,
        AlertEventType type,
        MedicalAlertResponse alert
) {
}

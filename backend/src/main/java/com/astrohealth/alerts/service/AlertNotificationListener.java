package com.astrohealth.alerts.service;

import com.astrohealth.alerts.event.AlertNotificationEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
public class AlertNotificationListener {
    private final DoctorAlertSseService sseService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onAlertChange(AlertNotificationEvent event) {
        sseService.publish(event);
    }

    @Scheduled(fixedRate = 25_000)
    public void heartbeat() {
        sseService.heartbeat();
    }
}

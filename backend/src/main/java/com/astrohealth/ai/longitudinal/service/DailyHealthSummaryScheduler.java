package com.astrohealth.ai.longitudinal.service;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
@Component @RequiredArgsConstructor
public class DailyHealthSummaryScheduler {
    private final LongitudinalIntelligenceService intelligence;
    @Scheduled(cron = "0 5 0 * * *", zone = "${app.mission.time-zone:UTC}")
    public void generatePreviousMissionDay() { intelligence.generateYesterdayForAll(); }
}

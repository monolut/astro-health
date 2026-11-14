package com.astrohealth.metrics.service;

import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.enums.AlertType;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.entity.HealthCheckIn;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.repository.HealthCheckInRepository;
import com.astrohealth.exercise.service.ExerciseSessionService;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

/** Adds clearly marked synthetic profiles and history once; never mutates real measurements. */
@Component
@ConditionalOnProperty(name = "app.demo-data.enabled", havingValue = "true", matchIfMissing = true)
public class DemoHealthDataInitializer implements ApplicationRunner {
    private static final String EMAIL_PREFIX = "astra-demo-";
    private final AstronautRepository astronautRepository;
    private final UserRepository userRepository;
    private final HealthMetricRepository metricRepository;
    private final HealthCheckInRepository checkInRepository;
    private final MedicalAlertRepository alertRepository;
    private final ExerciseSessionService exerciseSessionService;
    private final PasswordEncoder passwordEncoder;

    public DemoHealthDataInitializer(AstronautRepository astronautRepository,
                                     UserRepository userRepository,
                                     HealthMetricRepository metricRepository,
                                     HealthCheckInRepository checkInRepository,
                                     MedicalAlertRepository alertRepository,
                                     ExerciseSessionService exerciseSessionService,
                                     PasswordEncoder passwordEncoder) {
        this.astronautRepository = astronautRepository;
        this.userRepository = userRepository;
        this.metricRepository = metricRepository;
        this.checkInRepository = checkInRepository;
        this.alertRepository = alertRepository;
        this.exerciseSessionService = exerciseSessionService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Set<String> crewIds = new TreeSet<>();
        userRepository.findAll().stream()
                .filter(user -> user.getRole() == UserRole.DOCTOR)
                .map(User::getCrewId).filter(Objects::nonNull).map(String::trim)
                .filter(crew -> !crew.isEmpty()).forEach(crewIds::add);
        crewIds.add("DEMO-CREW");

        Map<String, List<Astronaut>> profilesByCrew = new LinkedHashMap<>();
        int index = 1;
        for (String crewId : crewIds) {
            boolean alreadySeeded = userRepository.findAllByCrewIdAndRoleAndAstronautIsNotNull(crewId, UserRole.ASTRONAUT)
                    .stream().map(User::getAstronaut).filter(Objects::nonNull)
                    .anyMatch(profile -> profile.getFullName() != null && profile.getFullName().startsWith("DEMO ·"));
            if (alreadySeeded) continue;
            List<Astronaut> profiles = new ArrayList<>();
            for (int member = 1; member <= 3; member++) {
                String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
                Astronaut astronaut = astronautRepository.save(Astronaut.builder()
                        .fullName("DEMO · Astronaut " + index)
                        .nationality("SIMULATED")
                        .missionName("ASTRA Demonstration Mission")
                        .build());
                User account = User.builder()
                        .email(EMAIL_PREFIX + suffix + "@simulation.invalid")
                        .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                        .role(UserRole.ASTRONAUT)
                        .astronaut(astronaut)
                        .crewId(crewId)
                        .build();
                userRepository.save(account);
                profiles.add(astronaut);
                index++;
            }
            profilesByCrew.put(crewId, profiles);
        }

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        for (List<Astronaut> profiles : profilesByCrew.values()) {
            List<HealthMetric> measurements = new ArrayList<>();
            for (Astronaut astronaut : profiles) {
            double shift = (astronaut.getId() % 7) - 3;
            for (int daysAgo = 89; daysAgo >= 0; daysAgo--) {
                LocalDate day = today.minusDays(daysAgo);
                Instant measuredAt = day.atTime(8, 0).toInstant(ZoneOffset.UTC);
                int dayStartIndex = measurements.size();
                double wave = Math.sin(daysAgo * 0.61 + astronaut.getId()) * 0.5;
                boolean recentPoorSleep = daysAgo < 4;
                double sleep = recentPoorSleep ? 5.1 + (daysAgo * 0.17) : 7.2 + wave;
                double sleepQuality = recentPoorSleep ? 2 : 3.5 + wave;
                double fatigue = recentPoorSleep ? 4 : 2.1 + wave * 0.4;
                double stress = recentPoorSleep ? 4 : 2.2 + wave * 0.4;

                add(measurements, astronaut, MetricType.HEART_RATE, 69 + shift + wave * 6, "bpm", measuredAt);
                add(measurements, astronaut, MetricType.RESTING_HEART_RATE, 57 + shift + wave * 3, "bpm", measuredAt);
                add(measurements, astronaut, MetricType.SPO2, 97.5 + wave * 0.8, "%", measuredAt);
                add(measurements, astronaut, MetricType.CARDIOVASCULAR_STATUS, 4.2 + wave * 0.2, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.BLOOD_PRESSURE_SYSTOLIC, 116 + shift + wave * 4, "mmHg", measuredAt);
                add(measurements, astronaut, MetricType.BLOOD_PRESSURE_DIASTOLIC, 74 + wave * 3, "mmHg", measuredAt);
                add(measurements, astronaut, MetricType.BODY_TEMPERATURE, 36.6 + wave * 0.15, "°C", measuredAt);
                add(measurements, astronaut, MetricType.BLOOD_GLUCOSE, 91 + wave * 8, "mg/dL", measuredAt);
                add(measurements, astronaut, MetricType.BODY_WEIGHT, 74 + shift + wave * 0.2, "kg", measuredAt);
                add(measurements, astronaut, MetricType.BMI, 22.4 + wave * 0.1, "kg/m²", measuredAt);
                add(measurements, astronaut, MetricType.BONE_DENSITY, 1.12 - (89 - daysAgo) * 0.0002 + wave * 0.002, "g/cm²", measuredAt);
                add(measurements, astronaut, MetricType.MUSCLE_MASS, 31 + shift * 0.3 + wave * 0.25, "kg", measuredAt);
                add(measurements, astronaut, MetricType.SLEEP_DURATION, sleep, "h", measuredAt);
                add(measurements, astronaut, MetricType.SLEEP_QUALITY, sleepQuality, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.SLEEP_INTERRUPTION_COUNT, recentPoorSleep ? 3 : 1 + Math.round(Math.abs(wave)), "count", measuredAt);
                add(measurements, astronaut, MetricType.SLEEP_SCHEDULE_DEVIATION, 24 + Math.abs(wave * 40), "min", measuredAt);
                add(measurements, astronaut, MetricType.RECOVERY_SCORE, 84 - (recentPoorSleep ? 23 : 0) + wave * 5, "%", measuredAt);
                add(measurements, astronaut, MetricType.FATIGUE_LEVEL, fatigue, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.STRESS_LEVEL, stress, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.MOOD_LEVEL, 3.4 - (recentPoorSleep ? 0.7 : 0) + wave * 0.5, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.WELLBEING_LEVEL, 3.8 - (recentPoorSleep ? 0.5 : 0) + wave * 0.35, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.ANXIETY_LEVEL, 1.8 + stress * 0.35, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.PHYSICAL_ACTIVITY_LEVEL, 3.4 + wave * 0.4, "score_1_5", measuredAt);
                add(measurements, astronaut, MetricType.WATER_INTAKE, 2250 + wave * 250, "mL", measuredAt);
                add(measurements, astronaut, MetricType.CALORIE_INTAKE, 2380 + wave * 180, "kcal", measuredAt);
                add(measurements, astronaut, MetricType.NUTRITION_SCORE, 82 + wave * 6, "%", measuredAt);
                add(measurements, astronaut, MetricType.HYDRATION_STATUS, 84 + wave * 5, "%", measuredAt);
                add(measurements, astronaut, MetricType.RADIATION_EXPOSURE, 0.18 + Math.abs(wave) * 0.1, "mSv", measuredAt);
                add(measurements, astronaut, MetricType.OXYGEN_CONCENTRATION, 20.9 + wave * 0.1, "%", measuredAt);
                add(measurements, astronaut, MetricType.CO2_CONCENTRATION, 820 + wave * 70, "ppm", measuredAt);
                add(measurements, astronaut, MetricType.ENVIRONMENT_TEMPERATURE, 22.1 + wave * 0.6, "°C", measuredAt);
                add(measurements, astronaut, MetricType.HUMIDITY, 44 + wave * 4, "%", measuredAt);
                add(measurements, astronaut, MetricType.CABIN_PRESSURE, 101.2 + wave * 0.4, "kPa", measuredAt);
                add(measurements, astronaut, MetricType.SUIT_PRESSURE, 29.6 + wave * 0.2, "kPa", measuredAt);
                HealthCheckIn checkIn = checkInRepository.save(HealthCheckIn.builder()
                        .astronaut(astronaut).type(com.astrohealth.metrics.enums.CheckInType.EVENING)
                        .checkInDate(day).submittedAt(measuredAt)
                        .symptomSeverity(recentPoorSleep ? "Mild" : "None")
                        .reportedSymptoms(recentPoorSleep ? "Restless sleep" : null)
                        .observations("DEMO / SIMULATED daily wellbeing check-in.").build());
                for (int row = dayStartIndex; row < measurements.size(); row++) measurements.get(row).setCheckIn(checkIn);
                if (daysAgo % 2 == 0) {
                    exerciseSessionService.seedDemo(astronaut, measuredAt.minusSeconds(3600),
                            daysAgo % 4 == 0 ? "Resistance" : "Cardio", 40 + (daysAgo % 25),
                            3 + (daysAgo % 2), recentPoorSleep ? 62 : 82,
                            "DEMO / SIMULATED exercise record; informational only.");
                }
            }
            }
            List<HealthMetric> savedMetrics = metricRepository.saveAll(measurements);
            for (Astronaut astronaut : profiles) {
                HealthMetric recentSleep = savedMetrics.stream()
                        .filter(metric -> metric.getAstronaut().getId().equals(astronaut.getId()))
                        .filter(metric -> metric.getMetricType() == MetricType.SLEEP_DURATION)
                        .max(Comparator.comparing(HealthMetric::getMeasuredAt)).orElseThrow();
                alertRepository.save(MedicalAlert.builder()
                        .astronaut(astronaut).healthMetric(recentSleep)
                        .type(AlertType.SLEEP_DEFICIT).severity(AlertSeverity.MEDIUM)
                        .title("DEMO · Repeated short sleep")
                        .description("DEMO / SIMULATED informational rule: recent synthetic sleep records are below the example 6-hour reference. Not a diagnosis or clinical threshold.")
                        .status(AlertStatus.ACTIVE).build());
            }
        }
        ensureDemoCheckInCoverage(crewIds, today);
    }

    private void ensureDemoCheckInCoverage(Set<String> crewIds, LocalDate today) {
        Set<Long> seededAstronautIds = new HashSet<>();
        for (String crewId : crewIds) {
            userRepository.findAllByCrewIdAndRoleAndAstronautIsNotNull(crewId, UserRole.ASTRONAUT)
                    .stream().map(User::getAstronaut).filter(Objects::nonNull)
                    .filter(profile -> profile.getFullName() != null && profile.getFullName().startsWith("DEMO ·"))
                    .map(Astronaut::getId).forEach(seededAstronautIds::add);
        }
        for (Long astronautId : seededAstronautIds) {
            Astronaut astronaut = astronautRepository.findById(astronautId).orElse(null);
            if (astronaut == null) continue;
            LocalDate from = today.minusDays(89);
            List<HealthCheckIn> existing = checkInRepository.findAllByAstronaut_IdAndCheckInDateBetween(astronautId, from, today);
            Set<String> keys = new HashSet<>();
            existing.forEach(checkIn -> keys.add(checkIn.getCheckInDate() + ":" + checkIn.getType()));
            List<HealthCheckIn> missing = new ArrayList<>();
            for (int daysAgo = 89; daysAgo >= 0; daysAgo--) {
                LocalDate date = today.minusDays(daysAgo);
                for (com.astrohealth.metrics.enums.CheckInType type : com.astrohealth.metrics.enums.CheckInType.values()) {
                    if (keys.contains(date + ":" + type)) continue;
                    int hour = switch (type) {
                        case MORNING -> 7;
                        case AFTERNOON -> 14;
                        case EVENING -> 20;
                    };
                    boolean recentRestlessSleep = daysAgo < 3 && type == com.astrohealth.metrics.enums.CheckInType.MORNING;
                    missing.add(HealthCheckIn.builder()
                            .astronaut(astronaut)
                            .type(type)
                            .checkInDate(date)
                            .submittedAt(date.atTime(hour, 0).toInstant(ZoneOffset.UTC))
                            .symptomSeverity(recentRestlessSleep ? "Mild" : "None")
                            .reportedSymptoms(recentRestlessSleep ? "Restless sleep" : null)
                            .observations("DEMO / SIMULATED · " + type.name().toLowerCase(Locale.ROOT)
                                    + " mission readiness check-in; fictional example record.")
                            .build());
                }
            }
            checkInRepository.saveAll(missing);
        }
    }

    private void add(List<HealthMetric> rows, Astronaut astronaut, MetricType type,
                     double value, String unit, Instant measuredAt) {
        MetricDefinition.validate(type, BigDecimal.valueOf(value), unit);
        rows.add(HealthMetric.builder().astronaut(astronaut).metricType(type)
                .value(BigDecimal.valueOf(value).setScale(3, java.math.RoundingMode.HALF_UP))
                .unit(unit).measuredAt(measuredAt).source(MetricSource.SIMULATED)
                .externalReference("ASTRA seeded synthetic demonstration record")
                .datasetId("ASTRA_DEMO_90D").build());
    }
}

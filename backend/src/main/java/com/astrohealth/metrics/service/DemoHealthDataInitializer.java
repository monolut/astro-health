package com.astrohealth.metrics.service;

import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.enums.AlertType;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.ai.longitudinal.entity.AIAssistantMessage;
import com.astrohealth.ai.longitudinal.entity.CareInstruction;
import com.astrohealth.ai.longitudinal.entity.DailyHealthSummary;
import com.astrohealth.ai.longitudinal.entity.SymptomReport;
import com.astrohealth.ai.longitudinal.repository.AIAssistantMessageRepository;
import com.astrohealth.ai.longitudinal.repository.CareInstructionRepository;
import com.astrohealth.ai.longitudinal.repository.DailyHealthSummaryRepository;
import com.astrohealth.ai.longitudinal.repository.SymptomReportRepository;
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
import com.astrohealth.chat.entity.ChatMessage;
import com.astrohealth.chat.entity.Conversation;
import com.astrohealth.chat.repository.ChatMessageRepository;
import com.astrohealth.chat.repository.ConversationRepository;
import com.astrohealth.crew.CrewTask;
import com.astrohealth.crew.CrewTaskPriority;
import com.astrohealth.crew.CrewTaskRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

/** Adds clearly marked synthetic examples idempotently; never mutates real measurements. */
@Component
@Profile({"dev", "demo"})
@ConditionalOnProperty(name = "app.demo-data.enabled", havingValue = "true")
public class DemoHealthDataInitializer implements ApplicationRunner {
    private static final String EMAIL_PREFIX = "astra-demo-";
    private final AstronautRepository astronautRepository;
    private final UserRepository userRepository;
    private final HealthMetricRepository metricRepository;
    private final HealthCheckInRepository checkInRepository;
    private final MedicalAlertRepository alertRepository;
    private final ExerciseSessionService exerciseSessionService;
    private final PasswordEncoder passwordEncoder;
    private final SymptomReportRepository symptomReportRepository;
    private final DailyHealthSummaryRepository dailyHealthSummaryRepository;
    private final CareInstructionRepository careInstructionRepository;
    private final AIAssistantMessageRepository aiAssistantMessageRepository;
    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final CrewTaskRepository crewTaskRepository;

    public DemoHealthDataInitializer(AstronautRepository astronautRepository,
                                     UserRepository userRepository,
                                     HealthMetricRepository metricRepository,
                                     HealthCheckInRepository checkInRepository,
                                     MedicalAlertRepository alertRepository,
                                     ExerciseSessionService exerciseSessionService,
                                     PasswordEncoder passwordEncoder,
                                     SymptomReportRepository symptomReportRepository,
                                     DailyHealthSummaryRepository dailyHealthSummaryRepository,
                                     CareInstructionRepository careInstructionRepository,
                                     AIAssistantMessageRepository aiAssistantMessageRepository,
                                     ConversationRepository conversationRepository,
                                     ChatMessageRepository chatMessageRepository,
                                     CrewTaskRepository crewTaskRepository) {
        this.astronautRepository = astronautRepository;
        this.userRepository = userRepository;
        this.metricRepository = metricRepository;
        this.checkInRepository = checkInRepository;
        this.alertRepository = alertRepository;
        this.exerciseSessionService = exerciseSessionService;
        this.passwordEncoder = passwordEncoder;
        this.symptomReportRepository = symptomReportRepository;
        this.dailyHealthSummaryRepository = dailyHealthSummaryRepository;
        this.careInstructionRepository = careInstructionRepository;
        this.aiAssistantMessageRepository = aiAssistantMessageRepository;
        this.conversationRepository = conversationRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.crewTaskRepository = crewTaskRepository;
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
        for (String crewId : crewIds) {
            List<Astronaut> profiles = new ArrayList<>(userRepository
                    .findAllByCrewIdAndRoleAndAstronautIsNotNull(crewId, UserRole.ASTRONAUT)
                    .stream().map(User::getAstronaut).filter(this::isDemoProfile).limit(4).toList());
            profiles.sort(Comparator.comparing(Astronaut::getFullName));
            int profileNumber = nextDemoProfileNumber(profiles);
            int missingProfiles = Math.max(0, 4 - profiles.size());
            for (int member = 0; member < missingProfiles; member++) {
                String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
                Astronaut astronaut = astronautRepository.save(Astronaut.builder()
                        .fullName("DEMO · Astronaut " + profileNumber++)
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
            }
            profilesByCrew.put(crewId, profiles);
        }

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        for (List<Astronaut> profiles : profilesByCrew.values()) {
            List<HealthMetric> measurements = new ArrayList<>();
            for (int profileIndex = 0; profileIndex < profiles.size(); profileIndex++) {
            Astronaut astronaut = profiles.get(profileIndex);
            Set<String> existingDemoMetricKeys = metricRepository
                    .findAllByAstronaut_IdAndMeasuredAtGreaterThanEqualOrderByMeasuredAtAscIdAsc(
                            astronaut.getId(), today.minusDays(89).atStartOfDay().toInstant(ZoneOffset.UTC))
                    .stream().filter(metric -> metric.getSource() == MetricSource.SIMULATED)
                    .filter(metric -> "ASTRA_DEMO_90D".equals(metric.getDatasetId()))
                    .map(metric -> metricKey(metric.getMetricType(), metric.getMeasuredAt())).collect(java.util.stream.Collectors.toSet());
                double shift = (astronaut.getId() % 5) - 2;
            for (int daysAgo = 89; daysAgo >= 0; daysAgo--) {
                LocalDate day = today.minusDays(daysAgo);
                Instant measuredAt = day.atTime(8, 0).toInstant(ZoneOffset.UTC);
                int dayStartIndex = measurements.size();
                int allStartIndex = measurements.size();
                double wave = Math.sin(daysAgo * 0.61 + astronaut.getId()) * 0.5;
                boolean poorSleepScenario = profileIndex == 1 && daysAgo < 14;
                boolean monitoringScenario = profileIndex == 2 && daysAgo < 14;
                boolean criticalScenario = profileIndex == 3 && daysAgo == 0;
                boolean recentPoorSleep = poorSleepScenario && daysAgo < 4;
                double sleep = poorSleepScenario ? 5.4 + Math.min(daysAgo, 13) * 0.035 :
                        monitoringScenario ? 6.6 - (13 - daysAgo) * 0.055 : 7.25 + wave * 0.45;
                double sleepQuality = poorSleepScenario ? 2.3 : monitoringScenario ? 2.8 : 3.6 + wave * 0.4;
                double fatigue = poorSleepScenario ? 4.1 : monitoringScenario ? 3.8 : 2.2 + wave * 0.35;
                double stress = poorSleepScenario ? 3.9 : monitoringScenario ? 3.7 : 2.1 + wave * 0.35;

                add(measurements, astronaut, MetricType.HEART_RATE,
                        72 + shift + wave * 4 + (monitoringScenario ? (14 - daysAgo) * 2.3 : 0), "bpm", measuredAt);
                add(measurements, astronaut, MetricType.RESTING_HEART_RATE, 57 + shift + wave * 3, "bpm", measuredAt);
                double spo2 = criticalScenario ? 88.5 : monitoringScenario
                        ? 97.2 - (14 - daysAgo) * 0.2 + wave * 0.15 : 97.5 + wave * 0.8;
                add(measurements, astronaut, MetricType.SPO2, spo2, "%", measuredAt);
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
                add(measurements, astronaut, MetricType.RECOVERY_SCORE,
                        84 - (poorSleepScenario ? 19 : monitoringScenario ? 13 : 0) + wave * 5, "%", measuredAt);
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
                HealthCheckIn checkIn = checkInRepository.findByAstronautIdAndCheckInDateAndType(
                                astronaut.getId(), day, com.astrohealth.metrics.enums.CheckInType.EVENING)
                        .orElseGet(() -> checkInRepository.save(HealthCheckIn.builder()
                                .astronaut(astronaut).type(com.astrohealth.metrics.enums.CheckInType.EVENING)
                                .checkInDate(day).submittedAt(measuredAt)
                                .symptomSeverity(poorSleepScenario || monitoringScenario ? "Mild" : "None")
                                .reportedSymptoms(poorSleepScenario ? "Restless sleep; low energy" :
                                        monitoringScenario ? "Lower exercise recovery; low energy" : null)
                                .observations("DEMO / SIMULATED daily wellbeing check-in.").build()));
                for (int row = dayStartIndex; row < measurements.size(); row++) measurements.get(row).setCheckIn(checkIn);
                measurements.subList(allStartIndex, measurements.size()).removeIf(metric ->
                        existingDemoMetricKeys.contains(metricKey(metric.getMetricType(), metric.getMeasuredAt())));
                if (daysAgo % 2 == 0) {
                    exerciseSessionService.seedDemo(astronaut, measuredAt.minusSeconds(3600),
                            daysAgo % 4 == 0 ? "Resistance" : "Cardio", 40 + (daysAgo % 25),
                            3 + (daysAgo % 2), poorSleepScenario ? 62 : monitoringScenario ? 68 : 84,
                            "DEMO / SIMULATED exercise record; informational only.");
                }
            }
            }
            List<HealthMetric> savedMetrics = metricRepository.saveAll(measurements);
            for (int profileIndex = 0; profileIndex < profiles.size(); profileIndex++) {
                Astronaut astronaut = profiles.get(profileIndex);
                if (profileIndex == 0) continue; // The baseline scenario has no alert.
                MetricType alertMetricType = switch (profileIndex) {
                    case 1 -> MetricType.SLEEP_DURATION;
                    case 2 -> MetricType.HEART_RATE;
                    default -> MetricType.SPO2;
                };
                AlertType alertType = switch (profileIndex) {
                    case 1 -> AlertType.SLEEP_DEFICIT;
                    case 2 -> AlertType.ELEVATED_HEART_RATE;
                    default -> AlertType.LOW_SPO2;
                };
                List<MedicalAlert> existingAlerts = alertRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(astronaut.getId());
                if (existingAlerts.stream().anyMatch(alert -> alert.getType() == alertType
                        && alert.getTitle() != null && alert.getTitle().startsWith("DEMO ·"))) continue;
                HealthMetric alertMetric = savedMetrics.stream()
                        .filter(metric -> metric.getAstronaut().getId().equals(astronaut.getId()))
                        .filter(metric -> metric.getMetricType() == alertMetricType)
                        .max(Comparator.comparing(HealthMetric::getMeasuredAt))
                        .or(() -> metricRepository.findAllByAstronaut_IdAndMeasuredAtGreaterThanEqualOrderByMeasuredAtAscIdAsc(
                                        astronaut.getId(), today.minusDays(89).atStartOfDay().toInstant(ZoneOffset.UTC)).stream()
                                .filter(metric -> metric.getSource() == MetricSource.SIMULATED)
                                .filter(metric -> "ASTRA_DEMO_90D".equals(metric.getDatasetId()))
                                .filter(metric -> metric.getMetricType() == alertMetricType)
                                .max(Comparator.comparing(HealthMetric::getMeasuredAt))).orElse(null);
                if (alertMetric == null) continue;
                AlertSeverity severity = switch (profileIndex) {
                    case 1 -> AlertSeverity.MEDIUM;
                    case 2 -> AlertSeverity.MEDIUM;
                    default -> AlertSeverity.CRITICAL;
                };
                String title = switch (profileIndex) {
                    case 1 -> "DEMO · Repeated short sleep";
                    case 2 -> "DEMO · Monitoring trend";
                    default -> "DEMO · Critical SpO₂ scenario";
                };
                String description = switch (profileIndex) {
                    case 1 -> "SIMULATED workflow example: recent sleep records are below the fixed 6-hour demonstration reference. Review the source and mission context; this is not a diagnosis.";
                    case 2 -> "SIMULATED workflow example: review the recent heart-rate trend and associated records. Fixed demonstration rule only; not a clinical assessment.";
                    default -> "SIMULATED critical workflow scenario for demonstration only. The example value is not a live measurement or clinical decision; follow approved mission procedures.";
                };
                alertRepository.save(MedicalAlert.builder()
                        .astronaut(astronaut).healthMetric(alertMetric)
                        .type(alertType).severity(severity)
                        .title(title)
                        .description(description)
                        .status(AlertStatus.ACTIVE).build());
            }
        }
        ensureDemoCheckInCoverage(crewIds, today);
        ensureDemoLongitudinalCoverage(crewIds, today);
    }

    /** Adds missing longitudinal examples only to explicitly synthetic astronaut profiles. */
    private void ensureDemoLongitudinalCoverage(Set<String> crewIds, LocalDate today) {
        for (String crewId : crewIds) {
            List<User> members = userRepository.findAllByCrewIdAndRoleAndAstronautIsNotNull(crewId, UserRole.ASTRONAUT)
                    .stream().filter(user -> isDemoProfile(user.getAstronaut())).toList();
            User doctor = userRepository.findAll().stream()
                    .filter(user -> user.getRole() == UserRole.DOCTOR && crewId.equals(user.getCrewId()))
                    .findFirst().orElse(null);
            ensureDemoCrewTasks(crewId, members, today);

            for (int index = 0; index < members.size(); index++) {
                User astronautUser = members.get(index);
                Astronaut astronaut = astronautUser.getAstronaut();
                Long astronautId = astronaut.getId();
                List<SymptomReport> reports = symptomReportRepository
                        .findTop100ByAstronaut_IdOrderByReportedAtDesc(astronautId);
                String symptom = index == 1 ? "Restless sleep and lower energy" :
                        index == 2 ? "Mild fatigue after scheduled exercise" : "Transient muscle stiffness after planned training";
                int severity = index == 1 ? 3 : index == 2 ? 2 : 1;
                for (int daysAgo : new int[]{14, 7, 1}) {
                        LocalDate reportDate = today.minusDays(daysAgo);
                        String seedMarker = "DEMO / SIMULATED · seed-v1:" + reportDate;
                        boolean alreadyPresent = reports.stream().anyMatch(report ->
                                report.getOriginalDescription() != null && report.getOriginalDescription().contains(seedMarker));
                        if (alreadyPresent) continue;
                        symptomReportRepository.save(SymptomReport.builder().astronaut(astronaut)
                                .symptomKey(index == 1 ? "SLEEP_QUALITY" : index == 2 ? "FATIGUE" : "MUSCLE_STIFFNESS")
                                .originalDescription(seedMarker + " · " + symptom)
                                .durationDescription(daysAgo == 1 ? "Current demonstration check-in" : "Earlier demonstration entry")
                                .severity(severity).reportedAt(reportDate.atTime(9, 0).toInstant(ZoneOffset.UTC)).build());
                }

                if (dailyHealthSummaryRepository.findByAstronaut_IdAndMissionDate(astronautId, today).isEmpty()) {
                    String observed = index == 3 ? "REVIEW_EXAMPLE" : index == 1 ? "REST_AND_RECOVERY_FOCUS" : "ROUTINE_DEMO";
                    dailyHealthSummaryRepository.save(DailyHealthSummary.builder().astronaut(astronaut)
                            .missionDate(today).observedStatus(observed)
                            .summaryText("DEMO / SIMULATED · Sumată demonstrativă a check-in-urilor și măsurătorilor. Nu este o evaluare clinică și nu înlocuiește revizuirea medicului.")
                            .evidenceJson("{\"source\":\"SIMULATED\",\"dataset\":\"ASTRA_DEMO_90D\",\"note\":\"Fictional demonstration only\"}")
                            .ruleVersion("ASTRA_DEMO_LOCAL_V1").generatedAt(Instant.now()).build());
                }

                List<AIAssistantMessage> assistantHistory = aiAssistantMessageRepository
                        .findAllByAstronaut_Id(astronautId, PageRequest.of(0, 100));
                if (assistantHistory.stream().noneMatch(message -> "ASTRA_DEMO_LOCAL".equals(message.getModelVersion()))) {
                    aiAssistantMessageRepository.save(AIAssistantMessage.builder().astronaut(astronaut)
                            .speaker(AIAssistantMessage.Speaker.ASTRONAUT)
                            .content("DEMO / SIMULATED · Ce înseamnă eticheta de date demonstrative?")
                            .modelVersion("ASTRA_DEMO_LOCAL").build());
                    aiAssistantMessageRepository.save(AIAssistantMessage.builder().astronaut(astronaut)
                            .speaker(AIAssistantMessage.Speaker.ASSISTANT)
                            .content("DEMO / SIMULATED · Indică un exemplu fictiv folosit pentru demonstrarea interfeței. Nu reprezintă o măsurătoare live sau o concluzie medicală.")
                            .modelVersion("ASTRA_DEMO_LOCAL").build());
                }

                if (doctor == null) continue;
                List<CareInstruction> instructions = careInstructionRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(astronautId);
                if (instructions.stream().noneMatch(instruction -> isDemoText(instruction.getInstructionText()))) {
                    careInstructionRepository.save(CareInstruction.builder().astronaut(astronaut).doctor(doctor)
                            .instructionText("DEMO / SIMULATED · Exemplu de flux: consultă planul de misiune aprobat și discută orice schimbare cu ofițerul medical.")
                            .frequencyText("Exemplu pentru prezentare · nu este recomandare personalizată")
                            .startDate(today).status(CareInstruction.Status.PENDING_CONFIRMATION).build());
                }

                Conversation conversation = conversationRepository.findByAstronaut_IdAndDoctor_Id(astronautId, doctor.getId())
                        .orElseGet(() -> conversationRepository.save(Conversation.builder().astronaut(astronaut).doctor(doctor).build()));
                List<ChatMessage> chatHistory = chatMessageRepository.findAllByConversation_Id(conversation.getId(), PageRequest.of(0, 50)).getContent();
                if (chatHistory.stream().noneMatch(message -> isDemoText(message.getContent()))) {
                    chatMessageRepository.save(ChatMessage.builder().conversation(conversation).sender(astronautUser)
                            .content("DEMO / SIMULATED · Am verificat exemplul de telemetrie și eticheta sursei.").build());
                    chatMessageRepository.save(ChatMessage.builder().conversation(conversation).sender(doctor)
                            .content("DEMO / SIMULATED · Mulțumesc pentru confirmare. Acest mesaj ilustrează comunicarea din aplicație și nu conține o concluzie clinică.").build());
                }
            }
        }
    }

    private boolean isDemoProfile(Astronaut astronaut) {
        return astronaut != null && astronaut.getFullName() != null && astronaut.getFullName().startsWith("DEMO ·");
    }

    private int nextDemoProfileNumber(List<Astronaut> profiles) {
        return profiles.stream().map(Astronaut::getFullName).filter(Objects::nonNull)
                .map(name -> name.substring(name.lastIndexOf(' ') + 1))
                .mapToInt(number -> { try { return Integer.parseInt(number); } catch (NumberFormatException ignored) { return 0; } })
                .max().orElse(0) + 1;
    }

    private boolean isDemoText(String value) {
        return value != null && value.startsWith("DEMO / SIMULATED ·");
    }

    private void ensureDemoCrewTasks(String crewId, List<User> members, LocalDate today) {
        if (members.isEmpty()) return;
        List<CrewTask> current = crewTaskRepository.findAllByCrewIdOrderByIdAsc(crewId);
        if (current.stream().anyMatch(task -> task.getTitle() != null && task.getTitle().startsWith("DEMO / SIMULATED ·"))) return;
        List<String> titles = List.of("Crew readiness check", "Review cabin sensor log", "Verify emergency kit inventory");
        List<String> descriptions = List.of(
                "DEMO / SIMULATED · Exemplu de verificare a pregătirii echipajului. Confirmă checklistul aprobat al misiunii.",
                "DEMO / SIMULATED · Exemplu de revizuire a jurnalului senzorilor; nu implică o alertă sau măsurătoare reală.",
                "DEMO / SIMULATED · Exemplu de inventariere a echipamentului de urgență conform listei misiunii.");
        for (int i = 0; i < titles.size(); i++) {
            crewTaskRepository.save(CrewTask.builder().crewId(crewId)
                    .title("DEMO / SIMULATED · " + titles.get(i)).description(descriptions.get(i))
                    .priority(i == 2 ? CrewTaskPriority.HIGH : CrewTaskPriority.NORMAL)
                    .requiredQualification(null).assignedAstronaut(i == 0 ? members.get(0).getAstronaut() : null)
                    .estimatedHours(i + 1).status("ACTIVE").deadlineAt(today.plusDays(i + 1).atTime(12, 0).toInstant(ZoneOffset.UTC))
                    .reassignmentPermitted(true).postponementPermitted(i < 2).dependenciesJson("[]").build());
        }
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

    private String metricKey(MetricType type, Instant timestamp) {
        return LocalDate.ofInstant(timestamp, ZoneOffset.UTC) + ":" + type.name();
    }
}

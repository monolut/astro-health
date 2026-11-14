# Astronaut exercise countermeasures: research notes

**Reviewed:** 14 November 2026  
**Scope:** ISS long-duration exercise countermeasures. This is an implementation-oriented summary, not a flight prescription.

## Findings

Microgravity removes the continuous loading of upright posture and is associated with changes in aerobic capacity, muscle strength, and bone strength. Exercise is one part of NASA's countermeasure and health-monitoring program; NASA notes that responses vary between astronauts and that flight surgeons and conditioning specialists individualize plans. Exercise logs therefore support monitoring and communication, but cannot establish medical fitness or replace a crew member's approved plan.

The ISS uses three principal exercise systems:

- **T2 / COLBERT treadmill:** treadmill running or walking with a harness to provide loading. NASA's exercise technical brief describes T2 aerobic work as interval or continuous steady-state exercise. Historical ISS protocols often refer to the COLBERT (Combined Operational Load-Bearing External Resistance Treadmill); the current brief refers to T2.
- **CEVIS:** a cycle ergometer with vibration isolation and stabilization for recumbent or upright cycling and cardiovascular conditioning.
- **ARED:** Advanced Resistive Exercise Device, used for load-bearing strength exercise that helps counter muscle and bone deconditioning.

NASA public materials describe approximately **2–2.5 hours scheduled per day**. The 2025 NASA technical report specifies a recommended schedule of 2.5 hours/day, six days/week, including set-up and clean-up, with an average 27-minute aerobic session and 30–60 minutes resistance work. OCHMO-TB-031 (2023) also summarizes approximately 30 minutes metabolic/aerobic and 30–60 minutes resistive/strength training. Protocol descriptions vary by document and mission context; they are not user-configurable clinical targets in this module.

A 2025 NASA technical report's current-protocol table describes an average **27-minute** interval or steady-state aerobic session based on preflight VO₂peak of 70–100%, and **30–60 minutes** of resistance training. It describes increasing aerobic workload from monthly fitness evaluation and changes in VO₂peak, and resistance loads from bodyweight or preflight work, adjusted to comfort and capability. These are program-level descriptions; the app does not apply these values as individual targets.

For aerobic sessions, the brief reports ISS CEVIS and T2 prescriptions based on preflight testing: CEVIS work rates around **70–100% of preflight VO₂peak**, and T2 work based on **70–100% of preflight HRmax**. These are individualized protocol inputs, not safe generic thresholds. Published mission observations in the same brief report median session duration around 26 minutes on CEVIS and 27 minutes on T2, with broad distributions in heart rate. This variability reinforces why the application records observed values without judging them against a universal limit.

The technical brief describes resistance exercise as 30–60 minutes of load-bearing work, with astronauts' programs designed and monitored by specialists. It does not provide one universal set/repetition prescription for in-flight ARED sessions. The application therefore records optional loads, sets, and repetitions without suggesting a routine.

### Too little and too much training

NASA identifies reduced aerobic capacity, muscle strength, and bone strength as risks that can affect mission tasks. NASA's Human Research Roadmap notes that microgravity without countermeasures leads to muscle and cardiorespiratory deconditioning; current countermeasure effectiveness and individual responses remain areas of study. At the other extreme, astronaut conditioning specialists must balance multi-system countermeasures with avoiding overtraining injuries (Smith et al., 2022). NASA's 2025 report describes individualized exercise prescriptions monitored by the medical/conditioning team. AstroHealth therefore records observations and makes no automatic “missed target” or overtraining determination.

## What the module records

The feature stores the astronaut's reported exercise type, activity label, start time, duration, optional observed heart rate, treadmill distance/speed, cycle workload, optional resistance load/sets/repetitions, and notes. It calculates transparent summaries from those records (sessions and minutes by date/type). It does not calculate a fitness score, infer bone density or muscle condition, flag clinical thresholds, or recommend increasing/reducing training.

Exercise sessions are kept in a separate table linked to the authenticated astronaut. They are not health metrics or scheduled check-ins. In particular, an exercise heart-rate value is session context and is not silently inserted into the health-metric stream.

## Evidence and limits

| Evidence | Supported use | Limits |
| --- | --- | --- |
| NASA, *The Real Story About Astronaut Health Care in Space*, updated 17 Mar 2025 | Health effects, individualized monitoring, equipment, scheduled daily exercise time | Public overview; not a detailed prescription |
| NASA OCHMO-TB-031, *Exercise Overview*, dated 2 Oct 2023 | Equipment, approximate time prescription, aerobic intensity bases, mission exercise observations | Technical brief for reference; individual protocols and mission phases vary |
| NASA, *Astronaut Physiological Deconditioning and Exercise Prescription Countermeasures in Spaceflight*, NASA/SP-20250000273, 2025 | Current-protocol summary for aerobic and resistance exercise | Program-level overview, not a personal prescription |
| NASA Human Research Roadmap, *Risk of Reduced Cardiorespiratory and Musculoskeletal Fitness* | Deconditioning and possible effects on mission tasks | NASA risk overview; individual outcomes vary |
| Scott et al., 2023, *Effects of exercise countermeasures on multisystem function in long duration spaceflight astronauts* | Peer-reviewed analysis of aerobic, muscular, body-composition, and bone outcomes in ISS astronauts | Observational astronaut cohort; does not establish a universal individual target |
| Narici et al., 2021, systematic scoping review of musculoskeletal effects of spaceflight and exercise countermeasures | Summary of bone/muscle changes and incomplete/variable effectiveness of countermeasures | Heterogeneous studies; not a single treatment protocol |
| Smith et al., 2022, *Pre-flight exercise and bone metabolism predict unloading-induced bone loss due to spaceflight* | Notes the need to balance countermeasure dose with overtraining injury risk | Cohort research; not a dose prescription |

## Sources

1. NASA. [The Real Story About Astronaut Health Care in Space](https://www.nasa.gov/missions/station/faq-the-real-story-about-astronaut-health-care-in-space/). Page updated 17 March 2025.
2. NASA Office of the Chief Health & Medical Officer. [OCHMO-TB-031 Exercise Overview (HTML)](https://www.nasa.gov/ochmo-tb-031-exercise-overview-2/) and [PDF](https://www.nasa.gov/wp-content/uploads/2023/12/ochmo-tb-031-exercise-overview.pdf). Technical brief dated 2 October 2023.
3. Scott JM, et al. [Effects of exercise countermeasures on multisystem function in long duration spaceflight astronauts](https://pubmed.ncbi.nlm.nih.gov/36737441/). *npj Microgravity*. 2023.
4. Narici M, et al. [The effects of spaceflight microgravity on the musculoskeletal system of humans and animals, with an emphasis on exercise as a countermeasure: a systematic scoping review](https://pubmed.ncbi.nlm.nih.gov/33992043/). 2021.
5. NASA. [Astronaut Exercise](https://www.nasa.gov/missions/station/iss-research/astronaut-exercise/). Published 20 May 2024; equipment and ongoing research overview.
6. NASA. [Astronaut Physiological Deconditioning and Exercise Prescription Countermeasures in Spaceflight (NASA/SP-20250000273)](https://www.nasa.gov/wp-content/uploads/2025/02/sp-20250000273.pdf). 2025.
7. NASA Human Research Roadmap. [Risk of Reduced Cardiorespiratory and Musculoskeletal Fitness](https://www.nasa.gov/reference/risk-of-reduced-cardiorespiratory-and-musculoskeletal-fitness/). Updated 16 May 2025.
8. Smith SM, et al. [Pre-flight exercise and bone metabolism predict unloading-induced bone loss due to spaceflight](https://pmc.ncbi.nlm.nih.gov/articles/PMC8862023/). 2022.

## Interpretation used in AstroHealth

**Verified NASA information:** equipment categories, cardiovascular and resistive roles, broad time/intensity descriptions, and the need for individualized monitoring.  
**Implementation choices:** field validation limits are data-quality checks, not exercise safety cutoffs; summaries use UTC calendar days; the UI provides no target completion bar or medical recommendation.  
**Unavailable from these sources:** one universally applicable ARED set/repetition schedule, individualized workload prescriptions, and a safe universal heart-rate boundary. Those are intentionally not invented here.

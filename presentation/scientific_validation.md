# Scientific validation and responsible interpretation

ASTRA Health is a prototype for collecting and reviewing observations. It has not been clinically validated, tested in a flight environment, cleared as a medical device, or evaluated on a representative astronaut cohort. Generated values are fictional. The code's accepted bounds are input/data-quality constraints, not clinical reference ranges.

## Indicator review

| Indicator | Relevance supported by evidence | Current ASTRA meaning and responsible use | What ASTRA cannot infer |
|---|---|---|---|
| Heart rate / resting heart rate | Cardiovascular adaptation and fluid shifts are studied in microgravity; NASA describes cardiovascular changes and exercise as a countermeasure. | Store a value, unit, time, and provenance; current alert rules are fixed examples for manual heart-rate records. Consider activity, posture, device, fit, symptoms, and mission context. | Does not diagnose an arrhythmia, deconditioning, emergency, or cause. The alert cutoff is not a validated astronaut-care threshold. |
| Blood pressure | NASA studies cardiovascular regulation and postflight orthostatic intolerance; a BP reading depends on a cuff/device and measurement conditions. | Systolic and diastolic values are distinct metrics, grouped for display when timestamps are available. Record technique, posture, cuff, and context in real operations. | No BP alert rule or diagnosis is implemented. A single value is not a hypertension diagnosis. |
| SpO₂ | Oxygen saturation can be a useful observation; pulse-oximeter readings have device and context limitations. NLM notes possible error of several percentage points and influence from circulation, skin temperature, altitude, and pigmentation. | Current engine applies fixed example thresholds to manual `SPO2` records. A sensor reading must be checked against device/procedure context and symptoms. | Not a blood-gas test, diagnosis, or proof that a person is safe. Do not interpret the demo critical record as real. [MedlinePlus: Pulse Oximetry](https://www.medlineplus.gov/lab-tests/pulse-oximetry/) |
| Body temperature | Temperature varies with time of day, measurement site, activity, environment, and device. | Store value, unit, time, and source. Keep the measurement method with any clinical workflow. | No fever classification or clinical temperature alert currently exists. [MedlinePlus: Temperature Measurement](https://medlineplus.gov/ency/article/003400.htm) |
| Blood glucose | Glucose measurement is meaningful only with test type, meal/fasting timing, context, and assay/device; diagnosis generally requires appropriate laboratory criteria and confirmation. | `BLOOD_GLUCOSE` can store a single mg/dL value. The app does not model fasting state, A1C, oral glucose tolerance, or full laboratory context. | No diabetes screening, diagnosis, or interpretation. A single demo glucose value is illustrative only. [NIDDK: Diabetes Tests & Diagnosis](https://www.niddk.nih.gov/health-information/diabetes/overview/tests-diagnosis) |
| Sleep duration / quality | NASA reports sleep loss and circadian disruption as relevant to crew health and performance; environmental light, noise, and workload can matter. | Duration is hours; quality and interruptions are numeric/self-reported example fields. A rule flags manual durations below a fixed six-hour demo reference. | No validated sleep staging, circadian phase model, or diagnosis; no claim that the six-hour alert threshold is NASA policy. [NASA: Sleep Accommodations Technical Brief](https://www.nasa.gov/wp-content/uploads/2023/03/sleep-accomodations-technical-brief-ochmo.pdf) |
| Stress, mood, anxiety, wellbeing, fatigue | NASA research recognizes isolation/confinement, sleep, workload, and behavioral health as mission concerns. | These 1–5 values are coarse self-reports. Free-text symptom matching is keyword-based; it is not a validated survey. | No mental health diagnosis, psychiatric assessment, validated stress scale, or causal explanation. [NASA HRP hazards](https://www.nasa.gov/hrp/hazards/) |
| Bone density / muscle mass | Altered gravity can affect musculoskeletal fitness; NASA studies exercise and other countermeasures. | Numeric fields support charting when measurements are entered with a method, time, and unit. | No bone scan or body-composition device is connected; the Digital Twin skeleton is not measured from a patient. [NASA: Reduced Fitness Risk](https://www.nasa.gov/reference/risk-of-reduced-cardiorespiratory-and-musculoskeletal-fitness/) |
| Radiation exposure | NASA radiation monitoring uses specialized active/passive dosimetry and exposure analysis. | `RADIATION_EXPOSURE` can store an mSv record with provenance, if manually/imported/seeded. DONKI events are shown separately as space-weather context. | No onboard dosimeter feed, trajectory/radiation transport model, individual dose estimate from DONKI, or validated risk projection. [NASA Space Radiation](https://www.nasa.gov/directorates/esdmd/hhp/space-radiation/) |
| Physical activity / exercise and recovery | NASA describes exercise as a countermeasure for cardiovascular and musculoskeletal deconditioning; training context matters. | Exercise sessions store type, duration, intensity, and optional recovery; history graphs sum logged minutes. | No training prescription optimization or proof that a logged session achieved a physiological benefit. [NASA Exercise Overview](https://www.nasa.gov/ochmo-tb-031-exercise-overview-2/) |
| Environmental oxygen, CO₂, pressure, temperature, humidity | NASA identifies maintaining a safe closed habitat and tracking environmental conditions as relevant. | Supported numeric types can be saved and displayed with units and source. Current values may be SIMULATED. | No connection to a spacecraft Environmental Control and Life Support System sensor or operational certification. [NASA HRP hazards](https://www.nasa.gov/hrp/hazards/) |
| Nutrition, hydration, weight, BMI | These may provide mission-health context, but meaning depends on measurement protocols, mission context, and individual history. | Numeric fields and broad input bounds support recording and descriptive charts. | No diet analysis, hydration diagnosis, body-composition method, or astronaut-specific intervention model. |

## Alert wording

Alert severities in the code are workflow priorities for configured demonstration rules, not universal medical colors. Current manual measurement examples include heart rate above 100/120 bpm, SpO₂ below 94/90%, sleep below 6 hours, and self-reported fatigue at/above 4 on the app's 1–5 scale. These thresholds require clinical/mission review before operational use. The critical simulated SpO₂ alert is a demo scenario. A non-alert result means only that these specific rules did not match; it is not a “green/normal/cleared” result.

## Validation needed before operational use

1. Agree on device calibration, units, sampling frequency, and provenance requirements with flight medical and sensor teams.
2. Define intended-use population and operational context; obtain clinician/mission-specialist review of each threshold and workflow.
3. Validate against reference instruments and a suitable dataset; quantify sensitivity, specificity, false alarms, missingness, and subgroup/device effects.
4. Assess human factors, alert fatigue, offline behavior, access control, audit history, privacy, and failure modes.
5. Re-run security, database migration, load, and end-to-end tests against a disposable test environment; establish a controlled procedure for updating rules.

## Sources

- NASA HRP, [5 Hazards of Human Spaceflight](https://www.nasa.gov/hrp/hazards/).
- NASA HRP, [Risks of Human Spaceflight](https://www.nasa.gov/hrp/risks/).
- NASA OCHMO, [Sleep Accommodations Technical Brief](https://www.nasa.gov/wp-content/uploads/2023/03/sleep-accomodations-technical-brief-ochmo.pdf).
- NASA, [Cardiovascular Health in Microgravity](https://www.nasa.gov/missions/station/cardiovascular-health-in-microgravity/).
- NASA, [Risk of Reduced Cardiorespiratory and Musculoskeletal Fitness](https://www.nasa.gov/reference/risk-of-reduced-cardiorespiratory-and-musculoskeletal-fitness/).
- NASA, [Space Radiation](https://www.nasa.gov/directorates/esdmd/hhp/space-radiation/).
- NASA, [Exercise Overview](https://www.nasa.gov/ochmo-tb-031-exercise-overview-2/).
- U.S. National Library of Medicine, [Pulse Oximetry](https://www.medlineplus.gov/lab-tests/pulse-oximetry/) and [Temperature Measurement](https://medlineplus.gov/ency/article/003400.htm).
- NIDDK, [Diabetes Tests & Diagnosis](https://www.niddk.nih.gov/health-information/diabetes/overview/tests-diagnosis).
- NHLBI/NIH, [High Blood Pressure: Diagnosis](https://www.nhlbi.nih.gov/health/high-blood-pressure/diagnosis).

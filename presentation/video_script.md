# ASTRA Health — video voice-over

**Target runtime: 2:55.** This is the same voice-over as the oral pitch so the video and live presentation make the same claims. Allow short pauses at scene changes. Every synthetic measurement shown must remain visibly labeled **SIMULATED / DEMO**.

### 0:00–0:20 — The challenge

On a long-duration mission, a health change can be difficult to interpret when the crew is far from Earth. NASA describes radiation, isolation, distance, altered gravity, and closed environments as major human-spaceflight hazards. ASTRA Health explores how one workspace could make personal observations easier to review.

### 0:20–0:45 — The workspace

ASTRA Health is a prototype for astronaut self-reporting and crew medical review. It brings measurements, check-ins, exercise records, reference material, and informational alerts into one interface. The application separates astronaut-entered records, wearable samples, NASA research metadata, and synthetic demonstration data by source.

### 0:45–1:15 — Digital Twin and telemetry

The Digital Twin is an interactive 3D visualization: I can rotate the model and select supported regions. It is a navigation aid, not a scan or a patient-specific physiological simulation. In Telemetry, charts display stored time-stamped values such as heart rate and oxygen saturation. The demo series are synthetic, while API mode reads records from the configured backend.

### 1:15–1:45 — Self-report and trends

A crew member can submit a check-in and supported measurements. Health Insights then summarizes daily medians, compares a selected period with an earlier personal period, and can show statistical process-control signals when enough dated data exist. These signals are exploratory: they are not diagnoses, clinical risk scores, or predictions.

### 1:45–2:15 — Medical review

For a registered doctor assigned to the demonstration crew, Medical Operations can list crew members and their recorded measurements and alerts. The alert rules are explicit examples, and simulated alerts are read-only. A missing alert does not mean a person is medically cleared. In this build, automatic rules run on manual measurements; raw Apple Watch samples are stored as sensor telemetry without triggering an alert per sample.

### 2:15–2:40 — Mission support

Guided Procedures and Emergency Center organize approved-reference steps and mission resources for quick access. They do not replace a clinician, mission control, or an approved flight procedure. NASA's open repository is used here for research discovery and context, while DONKI contributes space-weather event context; neither is converted into an individual medical measurement.

### 2:40–2:55 — Impact

Our MVP demonstrates a clear way to collect, label, and review astronaut-health observations while keeping data provenance visible. The next step is validation with clinicians and mission specialists, then carefully governed sensor integration. ASTRA Health is a decision-support prototype, not an autonomous medical system. Thank you.

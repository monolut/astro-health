# ASTRA Health — jury pitch and live demo

**Target:** 2:55 total. Read conversationally at about 125–135 words/minute; leave the timed gaps for the visible actions. The script is aligned to the current repository. All crew measurements shown during this demo must be labeled **SIMULATED / DEMO**.

## 0:00–0:20 — Opening and challenge (20 s)

**Say:** “On a long-duration mission, a health change can be difficult to interpret when the crew is far from Earth. NASA describes radiation, isolation, distance, altered gravity, and closed environments as major human-spaceflight hazards. ASTRA Health explores how one workspace could make personal observations easier to review.”

**Page/action:** Start on `index.html`. Keep the title and mission status in view; point to the health overview. Avoid implying the displayed values are live.

**Transition:** Select Digital Twin.

## 0:20–0:45 — Our solution (25 s)

**Say:** “ASTRA Health is a prototype for astronaut self-reporting and crew medical review. It brings measurements, check-ins, exercise records, reference material, and informational alerts into one interface. The application separates astronaut-entered records, wearable samples, NASA research metadata, and synthetic demonstration data by source.”

**Page/action:** Dashboard. Briefly indicate source labels and the Digital Twin entry card.

**Transition:** Open Digital Twin.

## 0:45–1:15 — Digital Twin and monitoring (30 s)

**Say:** “The Digital Twin is an interactive 3D visualization: I can rotate the model and select supported regions. It is a navigation aid, not a scan or a patient-specific physiological simulation. In Telemetry, charts display stored time-stamped values such as heart rate and oxygen saturation. The demo series are synthetic, while API mode reads records from the configured backend.”

**Page/action:** `twin.html`: rotate once, select one available region, return. Then open `telemetry.html` and show one time series and its timestamp/source label. Don't imply the anatomy is linked to the chart unless API mode confirms it.

**Transition:** Open Self-Assessment.

## 1:15–1:45 — Self-report and trends (30 s)

**Say:** “A crew member can submit a check-in and supported measurements. Health Insights then summarizes daily medians, compares a selected period with an earlier personal period, and can show statistical process-control signals when enough dated data exist. These signals are exploratory: they are not diagnoses, clinical risk scores, or predictions.”

**Page/action:** `assessment.html` (show the form; do not submit into a real crew database during a jury demo), then `insights.html` to show baseline, trend, and one method note. Point out DEMO source if applicable.

**Transition:** Open the physician view.

## 1:45–2:15 — Alerts and medical staff (30 s)

**Say:** “For a registered doctor assigned to the demonstration crew, Medical Operations can list crew members and their recorded measurements and alerts. The alert rules are explicit examples, and simulated alerts are read-only. A missing alert does not mean a person is medically cleared. In this build, automatic rules run on manual measurements; raw Apple Watch samples are stored as sensor telemetry without triggering an alert per sample.”

**Page/action:** `medical-center.html` / `alerts.html` with a doctor test account assigned to `DEMO-CREW`. Show the crew list and one labeled simulated alert. Do not click acknowledge/resolve on a simulated alert.

**Transition:** Open Guided Procedures.

## 2:15–2:40 — Mission support (25 s)

**Say:** “Guided Procedures and Emergency Center organize approved-reference steps and mission resources for quick access. They do not replace a clinician, mission control, or an approved flight procedure. NASA's open repository is used here for research discovery and context, while DONKI contributes space-weather event context; neither is converted into an individual medical measurement.”

**Page/action:** `procedures.html`, show the unselected state and a procedure overview; optionally show `emergency.html` or `nasa.html` if time permits. Do not start a live NASA sync in a timed pitch.

**Transition:** Return to Dashboard or hold on the product mark.

## 2:40–2:55 — Impact and close (15 s)

**Say:** “Our MVP demonstrates a clear way to collect, label, and review astronaut-health observations while keeping data provenance visible. The next step is validation with clinicians and mission specialists, then carefully governed sensor integration. ASTRA Health is a decision-support prototype, not an autonomous medical system. Thank you.”

**Page/action:** Return to Dashboard; hold the title for two seconds.

## Presenter cue card

- **Problem:** distance + five NASA spaceflight hazards.
- **Solution:** one source-labeled workspace; not a device or diagnosis.
- **Show:** Dashboard → Twin → Telemetry → Assessment/Insights → Doctor Alerts → Procedures.
- **Say “SIMULATED”:** for all generated records; verify API source tags before live demo.
- **Boundaries:** twin is a visualization; DONKI ≠ dose; OSDR metadata ≠ live telemetry; SPC ≠ clinical prediction; Apple Watch bridge is not a confirmed live watch connection.
- **Close:** review observations, preserve provenance, validate with medical/mission experts.

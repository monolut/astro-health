# Claim verification register

This register is the source of truth for pitch/video wording. **VERIFIED** means confirmed in code or a cited authoritative source; **PARTIALLY VERIFIED** means the path exists but its live environment/conditions were not exercised; **SIMULATED** means generated example records only; **PLANNED** is not present as an operational feature; **UNVERIFIED** means evidence is insufficient.

| Claim | Status | Evidence / approved wording |
|---|---|---|
| NASA HRP identifies five human spaceflight hazard categories: radiation, isolation/confinement, distance, gravity, and hostile/closed environments. | VERIFIED | [NASA HRP](https://www.nasa.gov/hrp/hazards/). This is problem context only; ASTRA is not NASA-endorsed. |
| ASTRA Health has a dashboard and source-labeled astronaut-health workspace. | VERIFIED | `frontend/index.html`, `frontend/js/charts.js`, shared API/data modules. Say “prototype workspace.” |
| The 3D Digital Twin is a live medical scan or a physiology-driven human model. | UNVERIFIED / false for current code | GLB files + `frontend/js/digital-twin.js`; describe it as an interactive 3D visualization/navigation aid. |
| User can select some supported body regions in the Digital Twin. | PARTIALLY VERIFIED | Click/region code and GLB interaction exist; no visual browser runtime check was done in this audit. Say “the page supports region selection” only after verifying on the demo computer. |
| Manual health entries and check-ins have backend API and persistence code. | PARTIALLY VERIFIED | Controllers/services/repositories exist; DB unavailable, no persistence execution in this review. |
| Synthetic DB seed has four coherent scenario profiles. | SIMULATED / PARTIALLY VERIFIED | Updated `DemoHealthDataInitializer` creates four profiles for a newly seeded crew; seeder was not run. Existing partially seeded crews are skipped and need safe inspection. |
| Demo records are actual astronaut/NASA health measurements. | SIMULATED / false | Source `SIMULATED`, labels `DEMO`; never call these real observations. |
| Current demo seeder was inserted into the PostgreSQL database during this review. | UNVERIFIED / false | No SQL was run; port 5432 was unavailable. |
| Alerts are evaluated on manual record submission and linked to an originating measurement. | PARTIALLY VERIFIED | `HealthMetricService` → `HealthAlertEngine` → repository/event path; no DB/API flow test in this review. |
| Apple Watch is live-connected and streams to this workstation/app. | UNVERIFIED | Companion/backend code provides an ingestion path; no physical watch/Xcode/device connection tested. Say “the backend has an ingestion endpoint” only. |
| NASA DONKI is used for space weather event context. | PARTIALLY VERIFIED | `NasaIntegrationService` fetches and maps DONKI JSON; sync disabled by default and not executed here. |
| NASA OSDR integration is an automatic live astronaut-health feed. | UNVERIFIED / false | Current code syncs study metadata and supports a separate CSV import; no live data flow to crew was confirmed. |
| DONKI events produce crew radiation dose in ASTRA. | UNVERIFIED / false | Code keeps event context separate from personal radiation measurements. |
| Health Insights uses descriptive time series and prototype SPC methods when enough dated values exist. | VERIFIED as code behavior | `frontend/js/insights.js`; 20 baseline + minimum 15 monitored values, nonzero baseline SD. This is not clinical validation. |
| ASTRA generates a validated risk score or forecast. | UNVERIFIED / false | No such formula/model found; say “we do not calculate this today.” |
| AI Companion diagnoses or recommends treatment. | UNVERIFIED / false | Prompt explicitly forbids diagnosis/prescription. Provider runtime not verified here. Call it an assistant prototype, not a medical AI. |
| Simulated alerts can be acknowledged or resolved in the doctor UI. | VERIFIED as false | Doctor service rejects SIMULATED alert mutation; do not demonstrate those buttons on seeded alerts. |
| A low/no alert count means an astronaut is medically normal. | VERIFIED as false | No normal/green alert entity or clinical clearance workflow; absence means only no configured rule matched/returned. |
| Medical Profiles exposes complete bloodwork. | UNVERIFIED / false | `BLOOD_GLUCOSE` numeric metric exists; no general blood panel entity/workflow found. |
| The app has a standalone Environment Monitoring page. | VERIFIED as false for current files | No `environment.html` current route found; environmental metric types remain in the shared metric model/views. |
| The PostgreSQL DB is in a known-good migration state and app starts on 8080. | UNVERIFIED | PostgreSQL not reachable; schema, Flyway history and boot were not inspected. |
| CSV NASA import was authorized for a doctor's assigned crew after the audit fix. | PARTIALLY VERIFIED | Security matcher and service membership check implemented; unit test added, execution pending test run. |

## Presentation rules

1. Use “prototype”, “explores”, “organizes”, and “supports review” for current product claims.
2. Say **SIMULATED** out loud whenever showing generated records.
3. Use “NASA-grounded problem framing / research context,” not “NASA powered/endorsed” or “live NASA health data.”
4. Say “statistical signal,” not “diagnosed anomaly / risk.”
5. Say “ingestion endpoint,” not “live Apple Watch integration,” until a real device demo is verified.
6. Do not say “normal,” “cleared,” “predicts,” “prevents,” or “saves lives” based on this MVP.

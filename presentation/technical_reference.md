# ASTRA Health — technical reference

## Architecture

- **Frontend:** static HTML pages and Vanilla JavaScript under `frontend/`; `frontend/js/api.js` centralizes HTTP calls, bearer tokens, API/local modes, and errors. Chart pages use Chart.js; the Digital Twin loads GLB assets and browser 3D libraries.
- **Backend:** Java 21, Spring Boot 4.1.2, Spring MVC, Spring Security/JWT, Bean Validation, Spring Data JPA, and scheduled jobs. Source is under `backend/src/main/java/com/astrohealth/`.
- **Persistence:** PostgreSQL. Main domain models include `User`, `Astronaut`, `HealthMetric`, `HealthCheckIn`, `ExerciseSession`, `MedicalAlert`, NASA event/study/sync records, chat messages, symptoms, daily summaries, care instructions, and crew tasks/alerts.
- **Schema management:** `application.yaml` enables Flyway baseline-on-migrate at version 1 and Hibernate `ddl-auto: update`. Checked-in migrations are V2–V11; no V1 migration is present. Actual DB/Flyway state was not inspected because PostgreSQL did not answer on localhost:5432. Do not treat these settings as evidence of successful startup or current migration history.
- **Authentication:** stateless bearer JWT, astronaut/doctor role checks, and crew membership checks in doctor services. Credentials and JWT secret are environment-provided; there are no usable demo astronaut passwords.

## Source and record flow

```text
Astronaut UI / Apple Watch companion / CSV import
            │
            ▼
   authenticated REST controllers
            │ validation + source label
            ▼
 HealthMetric / CheckIn / ExerciseSession
            │                 │
            │                 ├── manual measurement → HealthAlertEngine
            │                 │     → save matched alert → publish crew event
            │                 └── history → analytics/trend APIs → charts
            ▼
   PostgreSQL (configured; not reachable in this audit)

NASA DONKI / OSDR APIs ──> separate event and study metadata tables
                            (not personal dose or live vitals)
```

`HealthAlertEngine` currently analyzes MANUAL-source heart rate, SpO₂, sleep duration, and fatigue when the metric is saved. It locks/reloads the persisted metric and avoids duplicate alert rows for that same metric ID. Apple Watch SENSOR values are deduplicated by sample ID but intentionally do not trigger a rule for each raw sample. SIMULATED seed alerts are directly stored as demo workflow rows and are read-only in doctor actions.

## Important routes

| Route | Access / purpose |
|---|---|
| `POST /api/v1/auth/register`, `/register/astronaut`, `/register/doctor`, `POST /api/v1/auth/login` | Create accounts / issue session token |
| `GET/POST /api/v1/astronauts/me/quick-updates` | Read/save authenticated astronaut manual measurements |
| `GET/POST /api/v1/astronauts/me/check-ins` | Read/submit daily check-ins and supported measurements |
| `GET/POST /api/v1/astronauts/me/exercise-sessions` | Record/list exercise sessions |
| `GET /api/v1/astronauts/me/health-summary`, `/health-trends`, `/health-timeline`, `/health-patterns` | Astronaut history and analytics |
| `POST /api/v1/astronauts/me/sensors/apple-watch/heart-rate`, `GET .../heart-rate/latest` | Store/idempotently read a watch-sample integration record |
| `GET /api/v1/astronauts/me/alerts` | Astronaut alert list |
| `GET /api/v1/doctor/crew/astronauts`, `GET /api/v1/doctors/me/monitoring` | Doctor crew and monitoring views |
| `GET /api/v1/doctor/alerts`, `/active`, `/{id}`; `PATCH /{id}/acknowledge`, `/resolve` | Doctor's crew alerts; simulated alerts cannot be mutated |
| `GET /api/v1/doctors/me/astronauts/{id}/health-trends`, `/health-timeline`, `/health-summary`, `/check-ins`, `/exercise-sessions` | Doctor review of a crew-assigned astronaut |
| `POST /api/v1/astronauts/{id}/nasa/import` | Multipart OSDR-style CSV import; now restricted to doctors and assigned crew |
| `GET /api/v1/nasa/events`, `/studies`, `/references`, `/sync-status/{DONKI|OSDR}` | Read NASA context and sync state |
| `POST /api/v1/doctors/me/nasa/sync/donki`, `/osdr` | Authenticated doctor-triggered NASA synchronization |
| `POST /api/v1/astronauts/me/ai/symptoms`, `/assistant/messages`; `GET .../trends`, `/summaries`, `/instructions` | Personal symptom records, assistant and longitudinal summaries |
| `GET /api/v1/doctors/me/ai/overview` and `/astronauts/{id}/instructions` | Doctor AI overview and care instruction workflow |
| `GET /api/v1/astronauts/me/conversations`, `POST .../messages` and doctor equivalent | Persistent astronaut/doctor messaging |
| `GET /actuator/health` | Backend process health; not a database/Flyway integrity report |

Some route pairs are abbreviated in the table. Check controller mappings before using an endpoint in a client.

## Current frontend pages

Current route files include Dashboard (`index.html`), Digital Twin (`twin.html`), Telemetry, AI Companion, Insights & Risks, Self-Assessment, Sleep & Recovery, Exercise, NASA Data Center, Guided Procedures, Medical Records, Emergency Center, Alerts, and physician views for Medical Operations, Medical Profiles, Medical Activity, Crew Monitoring, and Crew Communications. `Environment Monitoring` is not a standalone current HTML route; habitat metric types exist and may appear in shared views. The project also has login/signup/settings/offline pages.

## NASA connections

- `NasaIntegrationService` performs bounded public DONKI event fetches and OSDR study metadata search; database uniqueness keys make those sync operations repeatable at record level.
- NASA OSDR CSV import maps supported measurements into `HealthMetric` and preserves dataset ID/file name/accession metadata. This is not automatic conversion of arbitrary research files.
- NASA source records live separately from personal health observations. DONKI is not a crew dosimeter.
- Auto sync is disabled by default after the safety configuration change; external connectivity is not verified here.

## AI and rules

- `LocalHealthAssistantService` builds a bounded record context and calls the configured Ollama/Gemini path; assistant prompts restrict diagnosis/prescribing, and fallback behavior exists. Provider reachability and response quality were not tested here.
- `LongitudinalIntelligenceService` records symptom text and applies deterministic keyword/rule grouping; `SymptomTrendAnalyzer` labels counts and report severity movement. Daily summaries describe observed records and expose evidence IDs/source fields.
- No trained medical ML model, validated prediction, or aggregate health risk score is evidenced in this repository.

## Safety/configuration notes

- Database credentials and JWT signing secret are resolved from environment variables. Do not check in `.env` or share secrets.
- Demo seeding is restricted to `dev`/`demo` Spring profiles, defaults off, and is not run by this audit. Use only an isolated demo DB after confirming its schema/history.
- The database was not reachable, so compile and isolated unit tests may be reported independently from API/database end-to-end validation. No claim is made here that the backend currently starts successfully.

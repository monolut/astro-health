# ASTRA Health

ASTRA Health uses a Vanilla JavaScript frontend in `frontend/` and a Spring Boot 4 / Java 21 backend in `backend/`. PostgreSQL is the persisted source of truth for backend accounts and health metrics. The frontend keeps a local demo mode for the modules that do not yet have backend APIs.

## Run locally

1. Install Java 21, Maven, PostgreSQL, and Python 3. Create a PostgreSQL database named `astro_health`.
2. In a PowerShell terminal, set backend credentials and (recommended) generate a private 256-bit JWT secret:

   ```powershell
   $env:DB_USERNAME = "postgres"
   $env:DB_PASSWORD = "<your PostgreSQL password>"
   $env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
   ```

   Flyway applies the SQL migrations on startup; JPA validates the resulting schema. The backend still has a public default JWT key in `application.yaml`; set `JWT_SECRET` before use outside a local demo.
3. From `backend/`, run `mvn spring-boot:run`. The API listens on `http://localhost:8080` and `GET /actuator/health` reports backend health.
4. From the repository root, run `python -m http.server 5500 --directory frontend`, then open `http://localhost:5500/login.html`. The backend allows browser API requests from local `localhost` and `127.0.0.1` development origins, including IntelliJ's `http://localhost:63342`.
5. The login and registration pages default to API mode. Their checkbox switches to the existing local demo authentication. On other pages, use the API Mode toggle in the sidebar or Settings. Set `window.ASTRA_API_ORIGIN` before `js/api.js` loads or set `localStorage.astra_api_origin` to change the backend origin.

The checked-in Maven wrapper is incomplete because `backend/.mvn/wrapper/maven-wrapper.properties` is absent. Use an installed Maven distribution until the wrapper is repaired. The frontend is static and has no package install step.

## Integrated API contract

The browser client centralizes URL construction, bearer-token handling, JSON parsing, and network/HTTP error messages in `frontend/js/api.js`.

| Feature | Backend endpoint | Frontend behavior |
| --- | --- | --- |
| Login | `POST /api/v1/auth/login` | Stores the returned short-lived JWT session in localStorage and sends it as `Authorization: Bearer …`. |
| Astronaut registration | `POST /api/v1/auth/register/astronaut` | Creates an astronaut account; public registration always creates the ASTRONAUT role. |
| Astronaut roster | `GET /api/v1/astronauts` | Backend scopes astronauts to the signed-in astronaut or doctor’s crew. Used by the Medical Center and roster-based views. |
| Medical profile | `GET /api/v1/astronauts/{id}` | Available in the API; role and crew are verified by backend. |
| Measurements | `GET/POST /api/v1/astronauts/{id}/metrics` | Used by assessment, sleep, dashboard, records, medical views, and Digital Twin. The backend authorizes ownership/doctor crew access. |
| Check-ins | `GET /api/v1/astronauts/me/check-ins`, `/today`; `POST /api/v1/astronauts/me/check-ins` | Available in the backend but not yet used by the frontend because it enforces mission-time submission windows. |
| Exercise sessions | `POST/GET /api/v1/astronauts/me/exercise-sessions`; `GET /{id}`, `/statistics` | Persists astronaut-owned ISS countermeasure sessions separately from health metrics and check-ins. Date filters accept ISO-8601 `from` and `to` instants. |
| NASA OSDR import | `POST /api/v1/astronauts/{id}/nasa/...` | Backend import functionality exists; no frontend import workflow is connected. |

The existing backend permits doctor registration through `POST /api/v1/auth/register/doctor` without an authenticated doctor check. It has no administrator role or safe public medical-account enrollment flow. This backend behavior was left unchanged as requested.

## Module status and limits

- **Connected to backend:** authentication and astronaut registration; dashboard measurements; self-assessment measurements supported by the API; sleep duration/quality/fatigue; Medical Records measurement table and exports; Medical Center roster and measurements; Digital Twin measurements; astronaut exercise session logging, history, and activity summaries. Exercise observations are not copied into health metrics, and API mode does not substitute demo workouts.
- **Persisted metric types:** `HEART_RATE`, `SPO2`, systolic/diastolic blood pressure, `SLEEP_DURATION`, `SLEEP_QUALITY`, `MOOD_LEVEL`, `STRESS_LEVEL`, `FATIGUE_LEVEL`, and `WELLBEING_LEVEL`. Backend sources are `MANUAL`, `DEVICE`, `SIMULATED`, and `NASA_OSDR`.
- **Partial/local only:** assessment symptoms, narrative notes, temperature, glucose, sleep bedtime/wake time/interruptions, medical notes, and symptom records have no matching backend fields/endpoints. Medical notes and reported symptoms remain browser-local. Assessment and sleep forms save their supported metrics as separate requests; if a request fails partway through, earlier metrics may already be persisted because the API has no batch transaction endpoint for these forms.
- **Not connected to a backend feature:** smart alert retrieval/acknowledgement, environment monitoring, medical records beyond health metrics, and health risk calculations. These rely on local/demo features or show unavailable status.
- **Clearly simulated:** charts with generated sample series, mission demo alerts, environmental samples, and bone-density examples in legacy demo areas. API mode does not label sample charts as real backend data. A metric whose source is `SIMULATED` remains simulated even though it is stored by the backend.
- Exercise protocols and the limits of the monitoring feature are documented in [`docs/astronaut-exercise-research.md`](docs/astronaut-exercise-research.md). The UI reports activity only; it does not provide a clinical target, diagnosis, or personalized training prescription.
- JWT access tokens expire after the backend’s configured TTL (15 minutes by default); sign in again when the API reports an expired session. No refresh-token endpoint exists.

## Verification

All frontend JavaScript files pass `node --check`, and `git diff --check` passes. Automated backend tests, backend startup, live HTTP requests, browser navigation, and PostgreSQL persistence could not be verified in this environment: Java/Maven are not installed, the Maven wrapper metadata is missing, and there is no running PostgreSQL instance available. No claim of database persistence testing is made.

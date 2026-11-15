# ASTRA Health

ASTRA Health is a Java 21 / Spring Boot 4 service with a PostgreSQL database and a static Vanilla JavaScript frontend. PostgreSQL is the source of truth for accounts, check-ins, measurements, exercise sessions, alerts, and analytics.

## Start locally

1. Install Java 21, Maven, PostgreSQL, and Python 3. Create a database named `astro_health`.
2. Set database credentials and a private JWT secret in PowerShell:

   ```powershell
   $env:DB_USERNAME = "postgres"
   $env:DB_PASSWORD = "<your PostgreSQL password>"
   $env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
   $env:ASTRA_DEMO_DATA_ENABLED = "true"
   ```

3. Start Spring Boot from `backend/`:

   ```powershell
   mvn spring-boot:run
   ```

   The API listens on `http://localhost:8080`; check `http://localhost:8080/actuator/health`.
4. In a second terminal, serve the frontend from the repository root:

   ```powershell
   python -m http.server 5500 --directory frontend
   ```

5. Open `http://localhost:5500/login.html`. Use the API Mode checkbox. To view the seeded crew, register a doctor with crew ID `DEMO-CREW`, then sign in. If you register a different crew, restart the backend once to seed that crew's synthetic profiles.

### macOS voice assistant stack

The integrated voice controls are inside the astronaut AI chat. Configure `.env` from `.env.example` (keep your existing `.env`; do not overwrite it) with database credentials and the installed Whisper/Piper paths. Defaults use `http://127.0.0.1:11434` for Ollama and `http://127.0.0.1:5001` for Piper with `en_US-lessac-medium`.

Start the configured local stack from the repository root:

```bash
./scripts/start-local-voice-stack.sh
```

The script checks PostgreSQL, the configured Ollama model, Whisper and FFmpeg, reuses Piper if the configured voice is available, and logs services under `~/Library/Logs/astrohealth/`. If the local JWT secret is unset or invalid, it uses a random in-memory secret for that run without editing `.env`; accounts need to sign in again after restart. Press Ctrl+C to stop only processes it started. Open `http://127.0.0.1:5500/login.html`, sign in as an astronaut, open **AI**, allow microphone access, choose **Voice Message** or **Live Conversation**, record, stop, then send. Live Conversation is turn-based: each turn ends before the next recording.

Set `ASTRA_DEMO_DATA_ENABLED=false` outside development. Synthetic astronaut accounts have random, unusable passwords; the doctor roster can view their records only through normal crew authorization.

The existing project has no checked-in Flyway migrations and has Flyway disabled. It uses the existing `spring.jpa.hibernate.ddl-auto=update` schema mechanism; an idempotent startup step removes stale Hibernate enum checks when expanding metric types. The demonstration data initializer is idempotent per crew and adds only profiles explicitly named `DEMO · …` and records with source `SIMULATED`. It does not alter user-submitted measurements. For production schema management, introduce versioned migrations before disabling Hibernate schema updates.

## Data model

- `HealthMetric` is the shared, timestamped, numeric measurement model. Its `MetricType` covers cardiovascular, body, sleep/recovery, mental wellbeing, nutrition/hydration, exercise projections, and mission environment measurements. Canonical units and broad data-quality ranges are enforced in `MetricDefinition`; ranges are not clinical thresholds.
- `HealthCheckIn` stores the check-in type/date, associated measurements, symptom severity, reported symptoms, and observations.
- `ExerciseSession` stores exercise type, duration, 1–5 intensity, optional recovery score, time, notes, and source. Its duration/intensity/recovery values are also projected into the shared `HealthMetric` history for charts and trends.
- `MedicalAlert` links to the source measurement. Simulated alerts are marked `SIMULATED` in the API and are read-only.
- Existing patterns/trend services calculate informational statistics from stored history. No predictive medical AI or diagnosis is introduced.

The default development initializer creates three synthetic astronaut profiles per crew. Per crew it writes 90 days of daily history (34 generic metric types per day), 270 evening check-ins, 135 exercise sessions, three exercise metric projections per session, and three explicitly marked demonstration sleep alerts. Recent short sleep is reflected in the synthetic fatigue, stress, mood, and recovery records. Restarting the app does not duplicate the seeded set.

## Main API routes

All routes use the existing bearer-token authentication and crew authorization rules.

| Route | Purpose |
| --- | --- |
| `GET /api/v1/astronauts/me/health-summary` | Latest values by metric type plus 90-day history in one response. |
| `GET /api/v1/doctors/me/astronauts/{id}/health-summary` | Same summary for an astronaut in the signed-in doctor's crew. |
| `GET /api/v1/astronauts/me/metrics` | Paginated metric history with type, source, and date filters. |
| `POST /api/v1/astronauts/me/quick-updates` | Save a validated manual measurement. |
| `GET/POST /api/v1/astronauts/me/check-ins` | Read or submit a check-in and its measurements, symptoms, and observations. Check-ins remain restricted to the configured mission-time windows. |
| `GET /api/v1/doctors/me/astronauts/{id}/check-ins` | Authorized check-in history for a doctor's assigned astronaut. |
| `GET/POST /api/v1/astronauts/me/exercise-sessions` | Read or save structured exercise and recovery records. |
| `GET /api/v1/doctors/me/astronauts/{id}/exercise-sessions` | Authorized exercise history for a doctor's assigned astronaut. |
| `GET /api/v1/astronauts/me/health-trends` | Historical aggregates and trend series. |
| `GET /api/v1/doctors/me/astronauts/{id}/health-trends` | Crew-authorized historical aggregates and trend series. |
| `GET /api/v1/astronauts/me/ai/voice/status` | Availability of Whisper, FFmpeg, the configured Ollama model, and Piper voice (astronaut role only). |
| `POST /api/v1/astronauts/me/ai/assistant/voice` | Multipart `audio` upload; transcribes, reuses assistant history, and returns a Piper WAV as `audioBase64`, with `transcription`, `assistantResponse`, message IDs, `audioContentType`, and optional `audioError`. |

The frontend centralizes API calls and errors in `frontend/js/api.js`. `window.ASTRA_API_ORIGIN` or `localStorage.astra_api_origin` can override the backend origin. CORS permits local development origins on `localhost` and `127.0.0.1`.

## Local ASTRO voice

ASTRO supports astronaut voice messages and manual turn-by-turn spoken conversations using local whisper.cpp, FFmpeg, the existing Ollama assistant, and Piper TTS. Install/configure the local models and services with the [macOS voice setup guide](docs/VOICE_SETUP_GUIDE.md); copy `.env.example` to `.env` and keep local credentials out of git. The speech models and binaries are not bundled, so voice readiness requires completing that setup.

## NASA space weather and research integration

NASA records are a separate domain from astronaut `HealthMetric` records. DONKI events are not used to infer a person's radiation dose, and OSDR study metadata is not treated as live telemetry or a diagnosis.

Optionally configure a NASA API key in the Spring Boot process environment (never in HTML, JavaScript, or a committed config file):

```powershell
$env:NASA_API_KEY = "<NASA API key>"
$env:NASA_DONKI_SYNC_ENABLED = "true"
$env:NASA_OSDR_SYNC_ENABLED = "true"
```

The backend uses these official interfaces:

- DONKI, `https://ccmc.gsfc.nasa.gov/DONKI-API/get/{FLR,CME,GST,SEP,IPS}` with UTC `startDate` and `endDate`. The CCMC endpoint became the official public DONKI API on 30 September 2026; the old `api.nasa.gov/DONKI` proxy now returns 404. `NASA_API_KEY`, when configured, remains server-side and is sent as `api_key`; the current public CCMC endpoint accepts requests without a key as well. DONKI retrieves a rolling 30-day window every 6 hours by default.
- NASA OSDR's documented public dataset Search API, `https://osdr.nasa.gov/osdr/data/search?term=spaceflight&type=cgene`, paged by `from`/`size`. It retrieves up to 1,000 dataset metadata rows once per day and does not download study data files. The live Search API returned Elasticsearch JSON metadata during implementation; the newer Biological Data API query route timed out from this runtime, so the bounded Search API is used for reliable discovery.

The first scheduled sync runs 45 seconds (DONKI) and 60 seconds (OSDR) after startup. Doctors can trigger either sync from `nasa.html`; read-only NASA endpoints require a signed-in user. Existing event and research records remain available when an upstream NASA service is unavailable. Sync outcomes and timestamps are exposed by `GET /api/v1/nasa/sync-status/{DONKI|OSDR}`. The event feed accepts `type`, `from`, and `to`; the OSDR feed accepts `q`, `category`, `mission`, `page`, and `size`.

NASA data is stored in `nasa_donki_events`, `nasa_osdr_studies`, and `nasa_sync_state`, created/updated by the project's existing Hibernate schema update configuration (the repository has Flyway dependencies but Flyway is disabled and has no applied migrations). Unique NASA event-type/identifier and OSDR accession constraints make sync repeatable. Existing user health measurements are not touched.

The `NASA Data Center` page shows stored event history, optional event classification/links, OSDR studies and source timestamps. Dashboard, Telemetry, Insights & Risks, Medical Operations, and Environment Monitoring show relevant NASA context separately from individual measurements. If an explicitly configured `NASA_API_KEY` is rejected, DONKI sync status reports the upstream error; the current CCMC and OSDR endpoints work without a key.

Optional sync interval overrides (milliseconds): `NASA_DONKI_INITIAL_DELAY_MS`, `NASA_DONKI_SYNC_INTERVAL_MS`, `NASA_OSDR_INITIAL_DELAY_MS`, and `NASA_OSDR_SYNC_INTERVAL_MS`.

## Connected pages

- **Dashboard:** fetches one health summary and renders current cardiovascular, body, sleep, wellbeing, exercise, nutrition/hydration, and environment values with timestamps and sources.
- **Telemetry:** charts heart rate, SpO₂, and a selected metric's 90-day history; validated Quick Updates save to PostgreSQL.
- **Sleep & Recovery:** displays latest sleep, interruption, recovery, fatigue, stress, mood, and wellbeing values plus the 90-day sleep trend.
- **Self-Assessment:** saves supported measurements and check-in symptom/observation details. It reports failure if persistence fails.
- **Exercise & Countermeasures:** saves structured exercise sessions to the backend; demo/local workouts remain separate in local mode.
- **Health Insights:** reads historical backend trends, patterns, and timeline events. Statistical signals are informational and source-labeled.
- **Medical Center and Medical Profiles:** load the authorized crew, latest metric summaries, alerts, measurements, timeline, submitted observations, and exercise history.
- **Medical Records:** loads measurements from the API and labels simulated records as `DEMO / SIMULATED`.

Digital Twin anatomical values, bone scan interaction, NASA import UI, and local demo mode are not connected to a live sensor/measurement service. API mode does not substitute static values when a backend metric is missing; it shows `Not available`, a backend error, or an empty state.

## Verification

Run backend tests with `mvn test` from `backend/`. Frontend scripts can be syntax-checked with:

```powershell
Get-ChildItem frontend/js/*.js | ForEach-Object { node --check $_.FullName }
```

NASA unit tests use mocked upstream responses to check DONKI field mapping, optional values, OSDR accession deduplication, and category extraction. To verify a live DONKI sync, start the backend and sign in as a doctor; `NASA_API_KEY` is optional for the current public CCMC API. An upstream API failure is recorded as an error and does not prevent ASTRA startup.

The initial integration test uses the configured PostgreSQL database; it verifies startup and persistent synthetic record counts. Do not point test runs at a production database. JWT access tokens expire after the configured TTL (15 minutes by default); there is no refresh-token endpoint.

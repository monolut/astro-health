# ASTRA Health

ASTRA Health is a Java 21 / Spring Boot 4 service with a PostgreSQL database and a static Vanilla JavaScript frontend. PostgreSQL is the source of truth for accounts, check-ins, measurements, exercise sessions, alerts, and analytics.

## Start locally on macOS

Install Java 21, PostgreSQL, Node.js, Python 3, and Xcode. Create the `astro_health` database and start PostgreSQL using the service manager installed with your PostgreSQL distribution.

Set backend credentials and a fresh JWT secret in the same Terminal session that will run Spring Boot:

```sh
export DB_USERNAME="postgres"
export DB_PASSWORD="<your PostgreSQL password>"
export JWT_SECRET="$(openssl rand -base64 32)"
export ASTRA_DEMO_DATA_ENABLED="true"
```

Start Spring Boot from `backend/`:

```sh
./mvnw spring-boot:run
```

The API listens on `http://localhost:8080`; check `http://localhost:8080/actuator/health`. Serve the static frontend from the repository root in another Terminal window:

```sh
python3 -m http.server 5500 --directory frontend
```

Open `http://localhost:5500/login.html`. Use the API Mode checkbox. To view the seeded crew, register a doctor with crew ID `DEMO-CREW`, then sign in. If you register a different crew, restart the backend once to seed that crew's synthetic profiles.

Set `ASTRA_DEMO_DATA_ENABLED=false` outside development. Synthetic astronaut accounts have random, unusable passwords; the doctor roster can view their records only through normal crew authorization.

The project uses versioned Flyway migrations under `backend/src/main/resources/db/migration/` and retains `spring.jpa.hibernate.ddl-auto=update` for the existing Hibernate-managed schema. Keep applied Flyway files in source control and add a new version for future schema changes. The demonstration data initializer is idempotent per crew and adds only profiles explicitly named `DEMO · …` and records with source `SIMULATED`. It does not alter user-submitted measurements.

## Data model

- `HealthMetric` is the shared, timestamped, numeric measurement model. Its `MetricType` covers cardiovascular, body, sleep/recovery, mental wellbeing, nutrition/hydration, exercise projections, and mission environment measurements. Canonical units and broad data-quality ranges are enforced in `MetricDefinition`; ranges are not clinical thresholds.
- `HealthCheckIn` stores the check-in type/date, associated measurements, symptom severity, reported symptoms, and observations.
- `ExerciseSession` stores exercise type, duration, 1–5 intensity, optional recovery score, time, notes, and source. Its duration/intensity/recovery values are also projected into the shared `HealthMetric` history for charts and trends.
- `MedicalAlert` links to the source measurement. Simulated alerts are marked `SIMULATED` in the API and are read-only.
- Apple Health samples use `HealthMetric` with source `SENSOR`, the HealthKit timestamp and sample identifier, and optional device metadata. They remain separate from scheduled Check-ins and manual Quick Updates.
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
| `POST/GET /api/v1/astronauts/me/sensor-measurements` | Import an idempotent HealthKit batch and read latest/history for the signed-in astronaut (`SENSOR` source). |
| `GET/POST /api/v1/astronauts/me/check-ins` | Read or submit a check-in and its measurements, symptoms, and observations. Check-ins remain restricted to the configured mission-time windows. |
| `GET /api/v1/doctors/me/astronauts/{id}/check-ins` | Authorized check-in history for a doctor's assigned astronaut. |
| `GET/POST /api/v1/astronauts/me/exercise-sessions` | Read or save structured exercise and recovery records. |
| `GET /api/v1/doctors/me/astronauts/{id}/exercise-sessions` | Authorized exercise history for a doctor's assigned astronaut. |
| `GET /api/v1/astronauts/me/health-trends` | Historical aggregates and trend series. |
| `GET /api/v1/doctors/me/astronauts/{id}/health-trends` | Crew-authorized historical aggregates and trend series. |

The frontend centralizes API calls and errors in `frontend/js/api.js`. `window.ASTRA_API_ORIGIN` or `localStorage.astra_api_origin` can override the backend origin. CORS permits local development origins on `localhost` and `127.0.0.1`.

## NASA space weather and research integration

NASA records are a separate domain from astronaut `HealthMetric` records. DONKI events are not used to infer a person's radiation dose, and OSDR study metadata is not treated as live telemetry or a diagnosis.

Optionally configure a NASA API key in the Spring Boot process environment (never in HTML, JavaScript, or a committed config file):

```sh
export NASA_API_KEY="<NASA API key>"
export NASA_DONKI_SYNC_ENABLED="true"
export NASA_OSDR_SYNC_ENABLED="true"
```

The backend uses these official interfaces:

- DONKI, `https://ccmc.gsfc.nasa.gov/DONKI-API/get/{FLR,CME,GST,SEP,IPS}` with UTC `startDate` and `endDate`. The CCMC endpoint became the official public DONKI API on 30 September 2026; the old `api.nasa.gov/DONKI` proxy now returns 404. `NASA_API_KEY`, when configured, remains server-side and is sent as `api_key`; the current public CCMC endpoint accepts requests without a key as well. DONKI retrieves a rolling 30-day window every 6 hours by default.
- NASA OSDR's documented public dataset Search API, `https://osdr.nasa.gov/osdr/data/search?term=spaceflight&type=cgene`, paged by `from`/`size`. It retrieves up to 1,000 dataset metadata rows once per day and does not download study data files. The live Search API returned Elasticsearch JSON metadata during implementation; the newer Biological Data API query route timed out from this runtime, so the bounded Search API is used for reliable discovery.

The first scheduled sync runs 45 seconds (DONKI) and 60 seconds (OSDR) after startup. Doctors can trigger either sync from `nasa.html`; read-only NASA endpoints require a signed-in user. Existing event and research records remain available when an upstream NASA service is unavailable. Sync outcomes and timestamps are exposed by `GET /api/v1/nasa/sync-status/{DONKI|OSDR}`. The event feed accepts `type`, `from`, and `to`; the OSDR feed accepts `q`, `category`, `mission`, `page`, and `size`.

NASA data is stored in `nasa_donki_events`, `nasa_osdr_studies`, and `nasa_sync_state` under the existing Hibernate schema update configuration. Unique NASA event-type/identifier and OSDR accession constraints make sync repeatable. Existing user health measurements are not touched.

The `NASA Data Center` page shows stored event history, optional event classification/links, OSDR studies and source timestamps. Dashboard, Telemetry, Insights & Risks, Medical Operations, and Environment Monitoring show relevant NASA context separately from individual measurements. If an explicitly configured `NASA_API_KEY` is rejected, DONKI sync status reports the upstream error; the current CCMC and OSDR endpoints work without a key.

Optional sync interval overrides (milliseconds): `NASA_DONKI_INITIAL_DELAY_MS`, `NASA_DONKI_SYNC_INTERVAL_MS`, `NASA_OSDR_INITIAL_DELAY_MS`, and `NASA_OSDR_SYNC_INTERVAL_MS`.

For a trusted HTTPS backend reachable from a physical iPhone, configure Spring Boot with `SERVER_SSL_ENABLED=true`, `SERVER_SSL_CERTIFICATE=/path/to/certificate.pem`, and `SERVER_SSL_PRIVATE_KEY=/path/to/private-key.pem`. Keep certificate and private-key files outside the repository.

## Connected pages

- **Dashboard:** fetches one health summary and renders current cardiovascular, body, sleep, wellbeing, exercise, nutrition/hydration, and environment values with timestamps and sources.
- **Telemetry:** charts heart rate, SpO₂, and a selected metric's 90-day history; validated Quick Updates save to PostgreSQL.
- **Apple Health:** AstroHealth Companion requests read access on iPhone, incrementally imports available HealthKit samples, and Telemetry shows synchronized values, source device, timestamps, and history. Missing samples are not synthesized.
- **Sleep & Recovery:** displays latest sleep, interruption, recovery, fatigue, stress, mood, and wellbeing values plus the 90-day sleep trend.
- **Self-Assessment:** saves supported measurements and check-in symptom/observation details. It reports failure if persistence fails.
- **Exercise & Countermeasures:** saves structured exercise sessions to the backend; demo/local workouts remain separate in local mode.
- **Health Insights:** reads historical backend trends, patterns, and timeline events. Statistical signals are informational and source-labeled.
- **Medical Center and Medical Profiles:** load the authorized crew, latest metric summaries, alerts, measurements, timeline, submitted observations, and exercise history.
- **Medical Records:** loads measurements from the API and labels simulated records as `DEMO / SIMULATED`.

Digital Twin anatomical values, bone scan interaction, NASA import UI, and local demo mode are not connected to a live sensor/measurement service. API mode does not substitute static values when a backend metric is missing; it shows `Not available`, a backend error, or an empty state.

## Verification

Run backend tests, including PostgreSQL sensor-sync integration checks, with `./mvnw clean test` from `backend/`. Frontend scripts can be syntax-checked with:

```sh
find frontend/js -type f -name '*.js' -print0 | xargs -0 -n1 node --check
```

NASA unit tests use mocked upstream responses to check DONKI field mapping, optional values, OSDR accession deduplication, and category extraction. To verify a live DONKI sync, start the backend and sign in as a doctor; `NASA_API_KEY` is optional for the current public CCMC API. An upstream API failure is recorded as an error and does not prevent ASTRA startup.

The initial integration test uses the configured PostgreSQL database; it verifies startup and persistent synthetic record counts. Do not point test runs at a production database. JWT access tokens expire after the configured TTL (15 minutes by default); there is no refresh-token endpoint.

## Apple Health / Apple Watch companion

The iOS app is in `ios/AstroHealthCompanion/AstroHealthCompanion.xcodeproj`. It reads HealthKit on the paired iPhone; a separate watchOS app is not required. Supported sample types include heart rate, HRV SDNN, steps, active energy, respiratory rate, sleep stages/duration, oxygen saturation, sleeping wrist temperature, and workout duration/energy when samples exist. HealthKit results vary by device, region, available permissions, and source app.

1. Install and launch Xcode, then open the project. Choose the `AstroHealthCompanion` scheme and an iPhone simulator or the paired iPhone 17 Pro.
2. In **Signing & Capabilities**, select a development team and enable **HealthKit** and **HealthKit Background Delivery** for the app identifier. The project declares the read and background-delivery entitlements; device signing still requires a provisioning profile for the selected team.
3. Run the app and enter the backend base URL and an existing astronaut login. The simulator can use `http://127.0.0.1:8080`; HTTP loopback is the only local exception. A physical iPhone must use a trusted HTTPS endpoint reachable over its network.
4. Sign in and select **Connect Apple Health** to review the system permission sheet. Then select **Synchronize now**. HealthKit observer queries and hourly background delivery are requested where supported, but iOS controls when background work runs. Incremental anchors advance only after a batch is accepted by the backend.
5. Open Telemetry in API mode to view the synchronized samples and history. A HealthKit empty result cannot distinguish a denied read permission from a store with no available samples.

Sensor imports use `MetricSource.SENSOR`, sample IDs, original timestamps, and optional source-device metadata. The endpoint binds ownership to the authenticated astronaut; it does not accept an astronaut ID. It never creates scheduled Check-ins or manual Quick Updates. HealthKit deletions remove only imported sensor records belonging to the signed-in astronaut. The app does not write HealthKit values or make diagnoses.

After installing/selecting full Xcode (Command Line Tools alone cannot build an iOS app), run core unit tests with `swift test` from `ios/AstroHealthCompanion/`. Build the simulator app with:

```sh
xcodebuild -project AstroHealthCompanion.xcodeproj -scheme AstroHealthCompanion \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro' CODE_SIGNING_ALLOWED=NO build
```

Background delivery and Apple Watch data availability must be verified on the signed physical iPhone; simulator results do not establish hardware availability.

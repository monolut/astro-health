# ASTRA Health

ASTRA Health is a Java 21 / Spring Boot 4 backend, PostgreSQL persistence layer, and static Vanilla JavaScript frontend. It organizes astronaut-entered or sensor-supplied health observations, crew review, informational alerts, procedure references, and NASA research/context records. It is an MVP and is not a medical device or diagnostic system.

## Safe local setup

Prerequisites: Java 21, PostgreSQL, and a browser. The Maven Wrapper is checked in (`backend/mvnw.cmd`), so a separate Maven installation is not required.

1. Configure environment variables in PowerShell. Do not put real credentials in tracked files:

   ```powershell
   $env:DB_USERNAME = "postgres"
   $env:DB_PASSWORD = "<your local PostgreSQL password>"
   $env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
   ```

2. Start the backend from `backend/`:

   ```powershell
   .\mvnw.cmd spring-boot:run
   ```

   The API uses port 8080. Health endpoint: `http://localhost:8080/actuator/health`.
3. In a second terminal from the repository root, serve the frontend:

   ```powershell
   python -m http.server 5500 --directory frontend
   ```

4. Open `http://localhost:5500/login.html` and enable API Mode for backend-backed views. The doctor and astronaut accounts must be registered through the application.

### Optional synthetic demo crew

Seeding is off by default. Use a dedicated, disposable local/demo database whose current schema and Flyway history you have checked first. Do not point the seeder at a database with real crew records.

```powershell
$env:SPRING_PROFILES_ACTIVE = "demo"
$env:ASTRA_DEMO_DATA_ENABLED = "true"
.\mvnw.cmd spring-boot:run
```

To seed the local PostgreSQL demo data, configure the local DB credentials and JWT secret, then run the backend with `SPRING_PROFILES_ACTIVE=demo` (or `--spring.profiles.active=demo`). This opt-in profile adds missing SIMULATED records for a four-profile demo roster, including health history, exercise, check-ins, sample alerts, summaries, symptoms, care workflow examples, and doctor/astronaut chat. It only writes records for astronauts whose names start with `DEMO ·`; it never replaces real health records. Seeded astronaut accounts have random unusable passwords; register a doctor with crew ID `DEMO-CREW` to view that roster. Demo records are fictional workflow examples, not NASA observations, medical advice, or clinically validated thresholds.

NASA DONKI and OSDR synchronization are off by default. To request them, set `NASA_DONKI_SYNC_ENABLED=true` and/or `NASA_OSDR_SYNC_ENABLED=true`; they require outbound network access. NASA API keys are optional and must remain environment-only. Gemini/Ollama behavior depends on provider configuration and may fall back to deterministic demo responses.

## Persistence and Flyway caution

The checked-in configuration enables Flyway with `baseline-on-migrate=true`, baseline version `1`, and Hibernate `ddl-auto: update`. The repository contains migrations `V2` through `V11` and no `V1` migration. This describes application configuration only: the PostgreSQL server used for this review was unavailable, so the actual `flyway_schema_history`, schema, migration checksums, and data were not inspected. Do not infer that baseline version 1 represents the current database. Do not start the application against a database whose history was deleted or whose migration state is uncertain until its schema and backup have been inspected and reconciled.

## Data and feature boundaries

- `HealthMetric` stores timestamped numeric measurements with source labels `MANUAL`, `SENSOR`, `NASA_OSDR`, or `SIMULATED`; `MetricDefinition` enforces canonical units and broad data-quality bounds, not clinical reference ranges.
- Check-ins, exercise sessions, medical alerts, symptoms, doctor instructions, chat, mission tasks, NASA DONKI events, and OSDR study metadata use separate persistent models.
- NASA DONKI events and OSDR study metadata are context/research records. The app does not convert DONKI solar events into individual astronaut radiation dose.
- The Apple Watch companion posts heart-rate samples to the authenticated backend endpoint. This is an integration path, not a verified live Apple Watch connection in this Windows workspace.
- Alerts are rule-based. Current automatic rules are called for manual measurements; the wearable sample endpoint records samples without firing an alert for each raw sample. Demo alerts are inserted as labeled examples and read-only.
- Insights includes descriptive trends and prototype statistical process-control methods. It does not generate a medical risk score or a clinically validated prediction.
- The Digital Twin's GLB is an interactive visualization; it is not computed from anatomy scans or a live physiological model.
- Local browser demo values and database seed records are separate data sources. API mode does not silently replace missing backend records with browser demo values.

## Verification

Run existing non-database unit tests from `backend/` with the Maven Wrapper. PostgreSQL integration tests and Spring Boot context tests use the configured database; do not run them until the database state has been inspected and a safe test database selected.

Frontend JavaScript syntax check from the repository root:

```powershell
Get-ChildItem frontend/js -Filter *.js -Recurse | ForEach-Object { node --check $_.FullName }
```

Presentation material and a source/claim audit are in [`presentation/`](presentation/).

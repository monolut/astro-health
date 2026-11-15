# Demo data setup and boundaries

The backend seeder is optional and runs only when both conditions are met:

- Spring profile `dev` or `demo` is active.
- `ASTRA_DEMO_DATA_ENABLED=true` is set.

The `demo` profile enables the seeder through `application-demo.yaml`; launch with `SPRING_PROFILES_ACTIVE=demo` or `--spring.profiles.active=demo`. Configure the local PostgreSQL credentials and JWT secret before startup. The normal profile remains opt-in and does not seed data.

It inserts clearly marked synthetic examples in the PostgreSQL database configured by the process. Use a dedicated local/demo database. It only touches astronaut profiles named `DEMO · …`; real astronaut records are not populated or overwritten. The application uses Flyway and Hibernate schema updates; do not use the demo profile against production or a database whose Flyway history is uncertain.

## New demo crews

For each crew, the seeder completes a four-profile synthetic roster, retaining existing demo profiles and adding only missing demo members. It backfills missing 90-day metric points, morning/afternoon/evening check-ins, and exercise sessions without duplicating matching seeded records. The four narratives are a steady baseline; recent short sleep and fatigue; a multi-day monitoring trend; and a critical SpO₂ workflow example. It also adds marked sample symptoms, a daily summary, an assistant conversation, a care-instruction example, and a doctor/astronaut chat when a doctor exists for the crew. Records carry `SIMULATED`/`DEMO` labels. Alerts and care examples illustrate workflows; they are not diagnoses or treatment plans.

Seeded astronaut accounts use random unusable passwords. A doctor must be registered with the same crew identifier (`DEMO-CREW` for the default demo roster) to access crew views. Do not tell the jury that seeded values are real or NASA data.

The initializer is repeatable for its marked records: it adds missing examples and does not delete or update existing measurements, check-ins, or user records. It does not attempt to repair Flyway history or alter schema objects.

## Browser-local demo data

`frontend/js/demo-data.js` and page-specific local demo handlers are separate from DB seed records. Browser local storage demo workflows are not persisted to the backend. In API mode, the dashboard and medical views read the PostgreSQL demo records; in local browser mode they continue to use browser-side sample data.

## Current review state

No database connection was available at `localhost:5432`, and no database credentials were available in the process environment. No SQL operation or demo insert was performed in the live local database. Run the application with the `demo` profile after verifying the intended local database and its Flyway history; the startup seeder then adds the marked sample records.

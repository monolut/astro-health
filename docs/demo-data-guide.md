# Demo health data

ASTRA can populate both the database and local demo screens with clearly marked synthetic records.

## Backend database

`app.demo-data.enabled` is enabled by default for local development and can be disabled with `ASTRA_DEMO_DATA_ENABLED=false`. On startup, the backend creates synthetic astronaut profiles for doctor crews that do not already have a demo crew. It creates 90 days of metric history, daily check-ins, exercise sessions, and limited example alerts. A startup backfill completes missing morning, afternoon, or evening check-ins for existing profiles whose names start with `DEMO ·`.

Synthetic measurements use source `SIMULATED` and a demo dataset reference. Example alerts are informational workflow examples, read-only, and explicitly say they are not diagnoses or clinical thresholds. The seeded astronaut accounts have random unusable passwords and cannot be used to sign in.

## Browser demo mode

Medical Profiles and Medical Activity generate repeatable-shape, date-stamped examples in memory for charts, check-ins, exercise history, and review screens. Smart Alerts saves its clearly labeled demo workflow examples in browser local storage per demo astronaut. These records are separate from backend records and do not represent real crew members or sensor readings.

## Before using real records

Disable backend seeding outside local development, verify the API mode and source labels, and keep demo and real crews separate. Avoid using generated records to evaluate clinical rules, train a medical model, or make care decisions.

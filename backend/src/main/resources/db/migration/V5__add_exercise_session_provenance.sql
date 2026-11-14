ALTER TABLE exercise_sessions
    ADD COLUMN IF NOT EXISTS source VARCHAR(30) NOT NULL DEFAULT 'MANUAL';

ALTER TABLE exercise_sessions
    ADD CONSTRAINT chk_exercise_session_source
    CHECK (source IN ('MANUAL', 'NASA_OSDR', 'SENSOR', 'SIMULATED'));

UPDATE exercise_sessions
SET source = 'SIMULATED'
WHERE name ILIKE 'DEMO / SIMULATED%'
   OR notes ILIKE 'DEMO / SIMULATED%';

-- Older local schemas may have been created before the exercise session name
-- column existed. Add it before the provenance backfill below references it.
ALTER TABLE exercise_sessions
    ADD COLUMN IF NOT EXISTS name VARCHAR(100);

UPDATE exercise_sessions
SET name = COALESCE(NULLIF(exercise_type, ''), 'Exercise session')
WHERE name IS NULL OR BTRIM(name) = '';

ALTER TABLE exercise_sessions
    ALTER COLUMN name SET NOT NULL;

ALTER TABLE exercise_sessions
    ADD COLUMN IF NOT EXISTS source VARCHAR(30) NOT NULL DEFAULT 'MANUAL';

ALTER TABLE exercise_sessions
    ADD CONSTRAINT chk_exercise_session_source
    CHECK (source IN ('MANUAL', 'NASA_OSDR', 'SENSOR', 'SIMULATED'));

UPDATE exercise_sessions
SET source = 'SIMULATED'
WHERE name ILIKE 'DEMO / SIMULATED%'
   OR notes ILIKE 'DEMO / SIMULATED%';

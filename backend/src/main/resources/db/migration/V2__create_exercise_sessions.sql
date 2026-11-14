CREATE TABLE IF NOT EXISTS exercise_sessions (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL,
    exercise_type VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
    intensity VARCHAR(20),
    average_heart_rate INTEGER CHECK (average_heart_rate BETWEEN 1 AND 250),
    maximum_heart_rate INTEGER CHECK (maximum_heart_rate BETWEEN 1 AND 250),
    distance_km NUMERIC(8, 3) CHECK (distance_km >= 0),
    speed_kph NUMERIC(7, 2) CHECK (speed_kph >= 0),
    workload_watts INTEGER CHECK (workload_watts BETWEEN 0 AND 5000),
    resistance_load_kg NUMERIC(8, 2) CHECK (resistance_load_kg >= 0),
    set_count INTEGER CHECK (set_count BETWEEN 1 AND 1000),
    repetition_count INTEGER CHECK (repetition_count BETWEEN 1 AND 1000),
    notes VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_exercise_hr_order CHECK (
        average_heart_rate IS NULL OR maximum_heart_rate IS NULL OR maximum_heart_rate >= average_heart_rate
    ),
    CONSTRAINT chk_exercise_set_pair CHECK ((set_count IS NULL) = (repetition_count IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_exercise_astronaut_started ON exercise_sessions (astronaut_id, started_at DESC);

-- Existing installations already have the JPA-managed astronauts table. On a clean
-- installation Flyway runs before Hibernate creates the rest of the application schema.
DO $$
BEGIN
    IF to_regclass('astronauts') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conrelid = 'exercise_sessions'::regclass AND contype = 'f'
       ) THEN
        ALTER TABLE exercise_sessions
            ADD CONSTRAINT fk_exercise_astronaut
            FOREIGN KEY (astronaut_id) REFERENCES astronauts(id);
    END IF;
END $$;

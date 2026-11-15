CREATE TABLE IF NOT EXISTS crew_medical_events (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL REFERENCES astronauts(id) ON DELETE RESTRICT,
    reason VARCHAR(30) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    expected_recovery_at TIMESTAMPTZ,
    operational_restrictions VARCHAR(1000),
    medical_notes VARCHAR(2000),
    status VARCHAR(20) NOT NULL,
    responsible_doctor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crew_event_astronaut_status ON crew_medical_events(astronaut_id,status);


CREATE TABLE IF NOT EXISTS crew_tasks (
    id BIGSERIAL PRIMARY KEY,
    crew_id VARCHAR(100) NOT NULL,
    title VARCHAR(180) NOT NULL,
    description VARCHAR(1000),
    priority VARCHAR(20) NOT NULL,
    required_qualification VARCHAR(100),
    assigned_astronaut_id BIGINT REFERENCES astronauts(id) ON DELETE SET NULL,
    estimated_hours INTEGER NOT NULL CHECK (estimated_hours BETWEEN 1 AND 24),
    status VARCHAR(20) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crew_task_crew ON crew_tasks(crew_id,status);

CREATE TABLE IF NOT EXISTS crew_schedules (
    id BIGSERIAL PRIMARY KEY,
    crew_id VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL,
    assignments_json TEXT NOT NULL,
    explanation VARCHAR(4000) NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL,
    reviewed_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_crew_schedule_crew_created ON crew_schedules(crew_id,generated_at);

CREATE TABLE IF NOT EXISTS crew_alerts (
    id BIGSERIAL PRIMARY KEY,
    crew_id VARCHAR(100) NOT NULL,
    dedup_key VARCHAR(180) NOT NULL UNIQUE,
    severity VARCHAR(20) NOT NULL,
    title VARCHAR(180) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    astronaut_id BIGINT REFERENCES astronauts(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL,
    acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    acknowledged_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_crew_alert_crew_status ON crew_alerts(crew_id,status);

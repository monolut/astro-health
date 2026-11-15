CREATE TABLE IF NOT EXISTS crew_schedule_acknowledgments (
    id BIGSERIAL PRIMARY KEY,
    schedule_id BIGINT NOT NULL REFERENCES crew_schedules(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    schedule_version BIGINT NOT NULL,
    acknowledged_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uk_crew_schedule_ack_user UNIQUE(schedule_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_crew_schedule_ack_user ON crew_schedule_acknowledgments(user_id,acknowledged_at);

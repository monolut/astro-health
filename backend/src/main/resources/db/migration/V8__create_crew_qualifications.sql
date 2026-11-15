CREATE TABLE IF NOT EXISTS crew_qualifications (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL REFERENCES astronauts(id) ON DELETE CASCADE,
    qualification VARCHAR(100) NOT NULL,
    verified BOOLEAN NOT NULL,
    verified_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crew_qualification_astronaut ON crew_qualifications(astronaut_id,qualification);

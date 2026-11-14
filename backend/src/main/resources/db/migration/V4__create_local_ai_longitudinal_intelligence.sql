CREATE TABLE IF NOT EXISTS ai_symptom_reports (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL,
    symptom_key VARCHAR(80) NOT NULL,
    original_description VARCHAR(2000) NOT NULL,
    duration_description VARCHAR(200),
    severity_0_10 INTEGER CHECK (severity_0_10 BETWEEN 0 AND 10),
    reported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ai_symptom_astronaut_time ON ai_symptom_reports (astronaut_id, reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_symptom_astronaut_key_time ON ai_symptom_reports (astronaut_id, symptom_key, reported_at DESC);

CREATE TABLE IF NOT EXISTS ai_assistant_messages (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL,
    speaker VARCHAR(20) NOT NULL CHECK (speaker IN ('ASTRONAUT','ASSISTANT')),
    content VARCHAR(5000) NOT NULL,
    model_version VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ai_message_astronaut_time ON ai_assistant_messages (astronaut_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_daily_summaries (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL,
    mission_date DATE NOT NULL,
    observed_status VARCHAR(40) NOT NULL,
    summary_text VARCHAR(5000) NOT NULL,
    evidence_json TEXT NOT NULL,
    rule_version VARCHAR(40) NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ai_daily_astronaut_date UNIQUE (astronaut_id, mission_date)
);
CREATE INDEX IF NOT EXISTS idx_ai_daily_date ON ai_daily_summaries (mission_date DESC);

CREATE TABLE IF NOT EXISTS ai_care_instructions (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL,
    doctor_id UUID NOT NULL,
    source_message_id BIGINT,
    instruction_text VARCHAR(1500) NOT NULL,
    frequency_text VARCHAR(300),
    start_date DATE,
    end_date DATE,
    status VARCHAR(30) NOT NULL CHECK (status IN ('PENDING_CONFIRMATION','ACTIVE','COMPLETED','OVERDUE','CANCELLED','REQUIRES_CLARIFICATION')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMPTZ,
    CONSTRAINT chk_ai_instruction_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_ai_instruction_astronaut_status ON ai_care_instructions (astronaut_id, status);

-- Add foreign keys when the JPA-owned base tables exist (clean Flyway runs precede Hibernate DDL).
DO $$
BEGIN
    IF to_regclass('astronauts') IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='fk_ai_symptom_astronaut') THEN
            ALTER TABLE ai_symptom_reports ADD CONSTRAINT fk_ai_symptom_astronaut FOREIGN KEY (astronaut_id) REFERENCES astronauts(id) ON DELETE CASCADE;
            ALTER TABLE ai_assistant_messages ADD CONSTRAINT fk_ai_message_astronaut FOREIGN KEY (astronaut_id) REFERENCES astronauts(id) ON DELETE CASCADE;
            ALTER TABLE ai_daily_summaries ADD CONSTRAINT fk_ai_daily_astronaut FOREIGN KEY (astronaut_id) REFERENCES astronauts(id) ON DELETE CASCADE;
            ALTER TABLE ai_care_instructions ADD CONSTRAINT fk_ai_instruction_astronaut FOREIGN KEY (astronaut_id) REFERENCES astronauts(id) ON DELETE CASCADE;
        END IF;
    END IF;
    IF to_regclass('users') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='fk_ai_instruction_doctor') THEN
        ALTER TABLE ai_care_instructions ADD CONSTRAINT fk_ai_instruction_doctor FOREIGN KEY (doctor_id) REFERENCES users(id);
    END IF;
    IF to_regclass('chat_messages') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='fk_ai_instruction_source_message') THEN
        ALTER TABLE ai_care_instructions ADD CONSTRAINT fk_ai_instruction_source_message FOREIGN KEY (source_message_id) REFERENCES chat_messages(id) ON DELETE SET NULL;
    END IF;
END $$;

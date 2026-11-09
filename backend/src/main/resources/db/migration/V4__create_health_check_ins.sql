
CREATE TABLE health_check_ins
(
    id            BIGSERIAL PRIMARY KEY,
    astronaut_id  BIGINT NOT NULL,
    check_in_type VARCHAR(20) NOT NULL,
    check_in_date DATE NOT NULL,
    submitted_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_checkin_astronaut
        FOREIGN KEY (astronaut_id)
            REFERENCES astronauts (id)
            ON DELETE CASCADE,

    CONSTRAINT chk_checkin_type
        CHECK (check_in_type IN ('MORNING', 'AFTERNOON', 'EVENING')),

    CONSTRAINT uk_checkin_astronaut_date_type
        UNIQUE (astronaut_id, check_in_date, check_in_type)
);

CREATE INDEX idx_checkin_astronaut_date
    ON health_check_ins (astronaut_id, check_in_date);

ALTER TABLE health_metrics
    ADD COLUMN IF NOT EXISTS check_in_id BIGINT;

ALTER TABLE health_metrics
    ADD COLUMN IF NOT EXISTS dataset_id VARCHAR(100);

ALTER TABLE health_metrics
    ADD COLUMN IF NOT EXISTS source_file_name VARCHAR(255);

ALTER TABLE health_metrics
    ADD CONSTRAINT fk_health_metric_checkin
        FOREIGN KEY (check_in_id)
            REFERENCES health_check_ins (id)
            ON DELETE SET NULL;

CREATE INDEX idx_metric_checkin
    ON health_metrics (check_in_id);

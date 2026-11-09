CREATE TABLE astronauts
(
    id          BIGSERIAL PRIMARY KEY,
    full_name   VARCHAR(150) NOT NULL,
    nationality VARCHAR(100),
    mission_name VARCHAR(150),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE health_metrics
(
    id                 BIGSERIAL PRIMARY KEY,
    astronaut_id       BIGINT NOT NULL,
    metric_type        VARCHAR(50) NOT NULL,
    value              NUMERIC(12, 4) NOT NULL,
    unit               VARCHAR(30) NOT NULL,
    measured_at        TIMESTAMPTZ NOT NULL,
    source             VARCHAR(30) NOT NULL,
    external_reference VARCHAR(255),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_health_metric_astronaut
        FOREIGN KEY (astronaut_id)
            REFERENCES astronauts (id)
            ON DELETE CASCADE
);

CREATE INDEX idx_metric_astronaut_time
    ON health_metrics (astronaut_id, measured_at DESC);

CREATE INDEX idx_metric_type
    ON health_metrics (metric_type);
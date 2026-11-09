ALTER TABLE health_metrics
    ADD COLUMN dataset_id VARCHAR(100);

ALTER TABLE health_metrics
    ADD COLUMN source_file_name VARCHAR(255);

CREATE INDEX idx_health_metrics_dataset_id
    ON health_metrics (dataset_id);
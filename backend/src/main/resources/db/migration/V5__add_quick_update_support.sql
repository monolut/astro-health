-- Add only columns that do not already exist.

ALTER TABLE health_metrics
    ADD COLUMN IF NOT EXISTS dataset_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS source_file_name VARCHAR(255);

-- Add foreign key only if it does not exist.
DO $$
    BEGIN
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.table_constraints
            WHERE constraint_name = 'fk_health_metric_checkin'
              AND table_name = 'health_metrics'
        ) THEN
            ALTER TABLE health_metrics
                ADD CONSTRAINT fk_health_metric_checkin
                    FOREIGN KEY (check_in_id)
                        REFERENCES health_check_ins (id)
                        ON DELETE SET NULL;
        END IF;
    END $$;

CREATE INDEX IF NOT EXISTS idx_metric_checkin
    ON health_metrics (check_in_id);

CREATE INDEX IF NOT EXISTS idx_metric_quick_update
    ON health_metrics (astronaut_id, measured_at DESC)
    WHERE check_in_id IS NULL;
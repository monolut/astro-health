package com.astrohealth.metrics.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Removes stale Hibernate enum checks from databases upgraded in place. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class MetricEnumConstraintInitializer implements ApplicationRunner {
    private final JdbcTemplate jdbc;

    public MetricEnumConstraintInitializer(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    public void run(ApplicationArguments args) {
        jdbc.execute("alter table if exists health_metrics drop constraint if exists health_metrics_metric_type_check");
        jdbc.execute("alter table if exists health_metrics drop constraint if exists health_metrics_source_check");
    }
}

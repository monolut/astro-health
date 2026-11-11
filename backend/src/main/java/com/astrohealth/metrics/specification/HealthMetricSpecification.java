
package com.astrohealth.metrics.specification;

import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

public final class HealthMetricSpecification {

    private HealthMetricSpecification() {
    }

    public static Specification<HealthMetric> filter(
            Long astronautId,
            MetricType metricType,
            MetricSource source,
            LocalDate from,
            LocalDate to
    ) {
        return (root, query, criteriaBuilder) -> {

            List<Predicate> predicates = new ArrayList<>();

            // Always restrict metrics to the requested astronaut
            predicates.add(
                    criteriaBuilder.equal(
                            root.get("astronaut").get("id"),
                            astronautId
                    )
            );

            // Filter by metric type
            if (metricType != null) {
                predicates.add(
                        criteriaBuilder.equal(
                                root.get("metricType"),
                                metricType
                        )
                );
            }

            // Filter by source
            if (source != null) {
                predicates.add(
                        criteriaBuilder.equal(
                                root.get("source"),
                                source
                        )
                );
            }

            // Start date: inclusive
            if (from != null) {
                predicates.add(
                        criteriaBuilder.greaterThanOrEqualTo(
                                root.get("measuredAt"),
                                from.atStartOfDay(ZoneOffset.UTC).toInstant()
                        )
                );
            }

            // End date: inclusive (implemented as exclusive next day)
            if (to != null) {
                predicates.add(
                        criteriaBuilder.lessThan(
                                root.get("measuredAt"),
                                to.plusDays(1)
                                        .atStartOfDay(ZoneOffset.UTC)
                                        .toInstant()
                        )
                );
            }

            return criteriaBuilder.and(
                    predicates.toArray(new Predicate[0])
            );
        };
    }
}

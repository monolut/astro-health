package com.astrohealth.metrics.specification;

import com.astrohealth.metrics.entity.HealthCheckIn;
import com.astrohealth.metrics.enums.CheckInType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public final class HealthCheckInSpecification {

    private HealthCheckInSpecification() {
    }

    public static Specification<HealthCheckIn> filter(
            Long astronautId,
            CheckInType type,
            LocalDate from,
            LocalDate to
    ) {
        return (root, query, criteriaBuilder) -> {

            List<Predicate> predicates = new ArrayList<>();

            predicates.add(
                    criteriaBuilder.equal(
                            root.get("astronaut").get("id"),
                            astronautId
                    )
            );

            if (type != null) {
                predicates.add(
                        criteriaBuilder.equal(root.get("type"), type)
                );
            }

            if (from != null) {
                predicates.add(
                        criteriaBuilder.greaterThanOrEqualTo(
                                root.get("checkInDate"),
                                from
                        )
                );
            }

            if (to != null) {
                predicates.add(
                        criteriaBuilder.lessThanOrEqualTo(
                                root.get("checkInDate"),
                                to
                        )
                );
            }

            return criteriaBuilder.and(
                    predicates.toArray(new Predicate[0])
            );
        };
    }
}
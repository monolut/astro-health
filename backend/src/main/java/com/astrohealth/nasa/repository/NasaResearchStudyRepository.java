package com.astrohealth.nasa.repository;

import com.astrohealth.nasa.entity.NasaResearchStudy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.domain.Specification;
import java.util.Optional;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import jakarta.persistence.criteria.Predicate;

public interface NasaResearchStudyRepository extends JpaRepository<NasaResearchStudy, Long>, JpaSpecificationExecutor<NasaResearchStudy> {
    boolean existsByAccession(String accession);
    Optional<NasaResearchStudy> findByAccession(String accession);

    default Page<NasaResearchStudy> search(String q, String category, String mission, Pageable pageable) {
        String normalizedQuery = normalize(q);
        String normalizedCategory = normalize(category);
        String normalizedMission = normalize(mission);
        Specification<NasaResearchStudy> specification = (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normalizedCategory != null) {
                predicates.add(criteriaBuilder.equal(root.<String>get("category"), normalizedCategory));
            }
            if (normalizedMission != null) {
                predicates.add(criteriaBuilder.like(
                        criteriaBuilder.lower(root.<String>get("mission")), containsPattern(normalizedMission)));
            }
            if (normalizedQuery != null) {
                String pattern = containsPattern(normalizedQuery);
                predicates.add(criteriaBuilder.or(
                        criteriaBuilder.like(criteriaBuilder.lower(root.<String>get("title")), pattern),
                        criteriaBuilder.like(criteriaBuilder.lower(root.<String>get("description")), pattern),
                        criteriaBuilder.like(criteriaBuilder.lower(root.<String>get("mission")), pattern),
                        criteriaBuilder.like(criteriaBuilder.lower(root.<String>get("accession")), pattern)));
            }
            return criteriaBuilder.and(predicates.toArray(Predicate[]::new));
        };
        Pageable orderedPage = pageable.getSort().isUnsorted()
                ? PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), Sort.by(Sort.Direction.ASC, "title"))
                : pageable;
        return findAll(specification, orderedPage);
    }

    private static String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String containsPattern(String value) {
        return "%" + value.toLowerCase(Locale.ROOT) + "%";
    }
}

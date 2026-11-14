package com.astrohealth.nasa.repository;

import com.astrohealth.nasa.entity.NasaResearchStudy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface NasaResearchStudyRepository extends JpaRepository<NasaResearchStudy, Long> {
    boolean existsByAccession(String accession);
    Optional<NasaResearchStudy> findByAccession(String accession);
    @Query("select s from NasaResearchStudy s where (:category is null or s.category = :category) and (:mission is null or lower(coalesce(s.mission,'')) like lower(concat('%',:mission,'%'))) and (:q is null or lower(s.title) like lower(concat('%',:q,'%')) or lower(coalesce(s.description,'')) like lower(concat('%',:q,'%')) or lower(coalesce(s.mission,'')) like lower(concat('%',:q,'%')) or lower(s.accession) like lower(concat('%',:q,'%'))) order by s.title")
    Page<NasaResearchStudy> search(@Param("q") String q, @Param("category") String category, @Param("mission") String mission, Pageable pageable);
}

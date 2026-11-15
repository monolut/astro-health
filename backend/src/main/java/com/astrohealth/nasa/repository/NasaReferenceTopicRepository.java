package com.astrohealth.nasa.repository;

import com.astrohealth.nasa.entity.NasaReferenceTopic;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NasaReferenceTopicRepository extends JpaRepository<NasaReferenceTopic, Long> {
    List<NasaReferenceTopic> findAllByOrderByCategoryAscIdAsc();
}

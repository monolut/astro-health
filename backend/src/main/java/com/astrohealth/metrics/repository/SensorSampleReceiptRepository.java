package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.SensorSampleReceipt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SensorSampleReceiptRepository extends JpaRepository<SensorSampleReceipt, Long> {
    boolean existsByAstronaut_IdAndExternalSampleId(Long astronautId, String externalSampleId);

    List<SensorSampleReceipt> findAllByAstronaut_IdAndExternalSampleIdIn(
            Long astronautId, Collection<String> externalSampleIds);
}

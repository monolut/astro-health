package com.astrohealth.nasa.repository;

import com.astrohealth.nasa.entity.NasaDonkiEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface NasaDonkiEventRepository extends JpaRepository<NasaDonkiEvent, Long> {
    boolean existsByEventTypeAndExternalId(String eventType, String externalId);
    Optional<NasaDonkiEvent> findByEventTypeAndExternalId(String eventType, String externalId);
    List<NasaDonkiEvent> findTop200ByOrderByEventDateDesc();
    List<NasaDonkiEvent> findTop200ByEventTypeOrderByEventDateDesc(String eventType);
    List<NasaDonkiEvent> findTop200ByEventDateBetweenOrderByEventDateDesc(Instant from, Instant to);
    List<NasaDonkiEvent> findTop200ByEventTypeAndEventDateBetweenOrderByEventDateDesc(String eventType, Instant from, Instant to);
}

package com.astrohealth.nasa.repository;

import com.astrohealth.nasa.entity.NasaSyncState;
import org.springframework.data.jpa.repository.JpaRepository;
public interface NasaSyncStateRepository extends JpaRepository<NasaSyncState, String> {}

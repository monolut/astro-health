
package com.astrohealth.nasa.service;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.exception.ResourceNotFoundException;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.nasa.dto.ImportReport;
import com.astrohealth.nasa.exception.InvalidCsvException;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NasaCsvImportService {

    private final NasaCsvParser csvParser;
    private final AstronautRepository astronautRepository;
    private final HealthMetricRepository healthMetricRepository;
    private final UserRepository userRepository;

    @Transactional
    public ImportReport importCsv(
            Long astronautId,
            String datasetId,
            MultipartFile file
    ) {

        validateRequest(datasetId, file);
        authorizeDoctorCrew(astronautId);

        Astronaut astronaut = astronautRepository.findById(astronautId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Astronaut not found with ID: " + astronautId
                        )
                );

        List<NasaCsvParser.ParsedMetric> parsedMetrics;

        try {
            parsedMetrics = csvParser.parse(file.getInputStream());
        } catch (IOException exception) {
            throw new InvalidCsvException(
                    "Cannot read uploaded file",
                    exception
            );
        }

        String fileName = file.getOriginalFilename();

        List<HealthMetric> metrics = new ArrayList<>();

        for (NasaCsvParser.ParsedMetric parsedMetric : parsedMetrics) {

            HealthMetric metric = HealthMetric.builder()
                    .astronaut(astronaut)
                    .checkIn(null)
                    .metricType(parsedMetric.metricType())
                    .value(parsedMetric.value())
                    .unit(parsedMetric.unit())
                    .measuredAt(parsedMetric.measuredAt())
                    .source(MetricSource.NASA_OSDR)
                    .externalReference(parsedMetric.externalReference())
                    .datasetId(datasetId)
                    .sourceFileName(fileName)
                    .build();

            metrics.add(metric);
        }

        List<HealthMetric> savedMetrics =
                healthMetricRepository.saveAll(metrics);

        return new ImportReport(
                astronautId,
                datasetId,
                fileName,
                savedMetrics.size(),
                Instant.now()
        );
    }

    private void authorizeDoctorCrew(Long astronautId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof User doctor)
                || doctor.getRole() != UserRole.DOCTOR || doctor.getCrewId() == null
                || doctor.getCrewId().isBlank()
                || !userRepository.existsByAstronaut_IdAndCrewId(astronautId, doctor.getCrewId())) {
            throw new AccessDeniedException("NASA data can only be imported by a doctor for an astronaut in the assigned crew.");
        }
    }

    private void validateRequest(
            String datasetId,
            MultipartFile file
    ) {

        if (datasetId == null || datasetId.isBlank()) {
            throw new InvalidCsvException("Dataset ID is required");
        }

        if (datasetId.length() > 100) {
            throw new InvalidCsvException("Dataset ID is too long");
        }

        if (file == null || file.isEmpty()) {
            throw new InvalidCsvException("CSV file is empty");
        }

        String fileName = file.getOriginalFilename();

        if (fileName == null ||
                !fileName.toLowerCase().endsWith(".csv")) {
            throw new InvalidCsvException(
                    "Only CSV files are supported"
            );
        }

        if (fileName.length() > 255) {
            throw new InvalidCsvException("File name is too long");
        }

        if (file.getSize() > 10 * 1024 * 1024) {
            throw new InvalidCsvException(
                    "Maximum file size is 10 MB"
            );
        }
    }
}

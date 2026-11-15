package com.astrohealth.metrics.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record SensorSyncRequest(
        @NotNull @Size(max = 500) List<@Valid SensorMeasurementInput> measurements,
        @NotNull @Size(max = 500) List<@NotBlank @Size(max = 255) String> deletedSampleIds
) {
}

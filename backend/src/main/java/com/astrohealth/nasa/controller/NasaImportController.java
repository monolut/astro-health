package com.astrohealth.nasa.controller;

import com.astrohealth.nasa.dto.ImportReport;
import com.astrohealth.nasa.service.NasaCsvImportService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/astronauts/{astronautId}/nasa")
@RequiredArgsConstructor
public class NasaImportController {

    private final NasaCsvImportService nasaCsvImportService;

    @PostMapping(
            value = "/import",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @ResponseStatus(HttpStatus.CREATED)
    public ImportReport importCsv(
            @PathVariable Long astronautId,
            @RequestParam String datasetId,
            @RequestParam("file") MultipartFile file
    ) {

        return nasaCsvImportService.importCsv(
                astronautId,
                datasetId,
                file
        );
    }
}
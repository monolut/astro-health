package com.astrohealth.nasa.dto;
import java.time.Instant;
public record NasaResearchStudyResponse(Long id, String accession, String title, String mission, String organism, String category, String description, String publicationReferences, String datasetUrl, String sourceUrl, String source, Instant retrievedAt) {}

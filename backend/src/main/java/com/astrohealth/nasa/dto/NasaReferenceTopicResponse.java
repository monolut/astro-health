package com.astrohealth.nasa.dto;

public record NasaReferenceTopicResponse(Long id, String category, String title, String summary,
                                         String relevance, String limitation, String sourceUrl,
                                         String sourceLabel) {}

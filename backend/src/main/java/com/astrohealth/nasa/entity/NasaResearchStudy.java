package com.astrohealth.nasa.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "nasa_osdr_studies", uniqueConstraints = @UniqueConstraint(name = "uk_nasa_osdr_accession", columnNames = "accession"), indexes = {@Index(name = "idx_nasa_osdr_category", columnList = "category"), @Index(name = "idx_nasa_osdr_mission", columnList = "mission")})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class NasaResearchStudy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true, length = 120) private String accession;
    @Column(nullable = false, length = 1000) private String title;
    @Column(length = 500) private String mission;
    @Column(length = 500) private String organism;
    @Column(nullable = false, length = 80) private String category;
    @Column(columnDefinition = "text") private String description;
    @Column(name = "publication_references", columnDefinition = "text") private String publicationReferences;
    @Column(name = "dataset_url", length = 1200) private String datasetUrl;
    @Column(name = "source_url", nullable = false, length = 1200) private String sourceUrl;
    @Column(name = "raw_metadata", columnDefinition = "text") private String rawMetadata;
    @Column(name = "retrieved_at", nullable = false) private Instant retrievedAt;
}

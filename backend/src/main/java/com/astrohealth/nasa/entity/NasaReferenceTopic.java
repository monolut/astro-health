package com.astrohealth.nasa.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "nasa_reference_topics", indexes = @Index(name = "idx_nasa_reference_category", columnList = "category"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class NasaReferenceTopic {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "topic_key", nullable = false, unique = true, length = 80) private String topicKey;
    @Column(nullable = false, length = 80) private String category;
    @Column(nullable = false, length = 220) private String title;
    @Column(nullable = false, columnDefinition = "text") private String summary;
    @Column(nullable = false, columnDefinition = "text") private String relevance;
    @Column(nullable = false, columnDefinition = "text") private String limitation;
    @Column(name = "source_url", nullable = false, length = 1200) private String sourceUrl;
    @Column(name = "source_label", nullable = false, length = 180) private String sourceLabel;
}

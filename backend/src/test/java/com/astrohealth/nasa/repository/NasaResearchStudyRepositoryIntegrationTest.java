package com.astrohealth.nasa.repository;

import com.astrohealth.nasa.entity.NasaResearchStudy;
import com.astrohealth.nasa.service.NasaIntegrationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** PostgreSQL integration coverage; the application test profile uses the configured PostgreSQL database. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class NasaResearchStudyRepositoryIntegrationTest {
    @Autowired private NasaResearchStudyRepository repository;
    @Autowired private NasaIntegrationService service;
    @Autowired private MockMvc mockMvc;

    private String token;
    private NasaResearchStudy zuluStudy;
    private NasaResearchStudy alphaStudy;

    @BeforeEach
    void insertStudies() {
        token = UUID.randomUUID().toString().replace("-", "").toLowerCase();
        zuluStudy = repository.saveAndFlush(study("OSD-" + token + "1", "Zulu title " + token,
                "Expedition Alpha " + token, "Cardiovascular response " + token, "SEARCH_CATEGORY_" + token));
        alphaStudy = repository.saveAndFlush(study("OSD-" + token + "2", "Alpha title " + token,
                "Expedition Beta " + token, "Bone density response " + token, "SEARCH_OTHER_" + token));
    }

    @Test
    void findsAllWithNullOrBlankFiltersAndKeepsStablePaginationOrder() {
        Page<NasaResearchStudy> all = repository.search(null, null, null, PageRequest.of(0, 100));
        assertThat(all.getTotalElements()).isGreaterThanOrEqualTo(2);

        Page<NasaResearchStudy> first = repository.search("title " + token, "", "  ", PageRequest.of(0, 1));
        Page<NasaResearchStudy> second = repository.search("title " + token, null, null, PageRequest.of(1, 1));
        assertThat(first.getTotalElements()).isEqualTo(2);
        assertThat(first.getContent()).containsExactly(alphaStudy);
        assertThat(second.getContent()).containsExactly(zuluStudy);

        assertThat(service.studies("  ", "", null, 0, 100))
                .containsExactlyElementsOf(service.studies(null, null, null, 0, 100));
    }

    @Test
    void searchesTitleMissionDescriptionAndAccessionWithoutCaseSensitivity() {
        assertThat(repository.search("zUlU TiTlE " + token.toUpperCase(), null, null, PageRequest.of(0, 10))
                .getContent()).containsExactly(zuluStudy);
        assertThat(repository.search(null, null, "eXpEdItIoN aLpHa " + token.toUpperCase(), PageRequest.of(0, 10))
                .getContent()).containsExactly(zuluStudy);
        assertThat(repository.search("cArDiOvAsCuLaR rEsPoNsE " + token.toUpperCase(), null, null, PageRequest.of(0, 10))
                .getContent()).containsExactly(zuluStudy);
        assertThat(repository.search(zuluStudy.getAccession().toLowerCase(), null, null, PageRequest.of(0, 10))
                .getContent()).containsExactly(zuluStudy);
    }

    @Test
    void combinesCategoryMissionAndTextFiltersAndReturnsDtoThroughApi() throws Exception {
        var filtered = service.studies("Zulu title " + token, "SEARCH_CATEGORY_" + token,
                "Alpha " + token, 0, 10);
        assertThat(filtered).hasSize(1);
        assertThat(filtered.getFirst().accession()).isEqualTo(zuluStudy.getAccession());
        assertThat(filtered.getFirst().title()).isEqualTo(zuluStudy.getTitle());

        mockMvc.perform(get("/api/v1/nasa/studies")
                        .param("q", zuluStudy.getAccession().toLowerCase())
                        .param("category", "SEARCH_CATEGORY_" + token)
                        .with(user("nasa-search-test").roles("ASTRONAUT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].accession").value(zuluStudy.getAccession()))
                .andExpect(jsonPath("$[0].title").value(zuluStudy.getTitle()));
    }

    private NasaResearchStudy study(String accession, String title, String mission, String description, String category) {
        return NasaResearchStudy.builder()
                .accession(accession)
                .title(title)
                .mission(mission)
                .category(category)
                .description(description)
                .sourceUrl("https://osdr.nasa.gov/osdr/data/osd/meta/999")
                .retrievedAt(Instant.now())
                .build();
    }
}

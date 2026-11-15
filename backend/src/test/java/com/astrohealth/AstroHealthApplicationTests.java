package com.astrohealth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import com.astrohealth.nasa.entity.NasaDonkiEvent;
import com.astrohealth.nasa.repository.NasaDonkiEventRepository;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AstroHealthApplicationTests {

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired private MockMvc mockMvc;
	@Autowired private NasaDonkiEventRepository nasaEventRepository;

	@Test
	void contextLoads() {
	}

	@Test
	void startupKeepsPersistentSyntheticHistoryAndProfiles() {
		assertTrue(count("select count(*) from astronauts where full_name like 'DEMO ·%'") >= 3);
		assertTrue(count("select count(*) from health_metrics where source = 'SIMULATED'") >= 9_000);
		assertTrue(count("select count(*) from health_check_ins where observations like 'DEMO / SIMULATED%'") >= 270);
		assertTrue(count("select count(*) from exercise_sessions where source = 'SIMULATED'") >= 130);
		assertTrue(count("select count(*) from medical_alerts where title like 'DEMO ·%'") >= 3);
	}

	@Test
	@Transactional
	void nasaEventApiReadsPersistedRecordsAndProtectsManualSync() throws Exception {
		nasaEventRepository.save(NasaDonkiEvent.builder().eventType("FLR").externalId("TEST-NASA-FLR-API")
				.title("NASA API persistence check").classification("M1.0").sourceUrl("https://api.nasa.gov/DONKI/FLR")
				.retrievedAt(java.time.Instant.now()).build());

		mockMvc.perform(get("/api/v1/nasa/events").param("type", "FLR").with(user("astronaut-test").roles("ASTRONAUT")))
				.andExpect(status().isOk()).andExpect(jsonPath("$[0].eventType").value("FLR"))
				.andExpect(jsonPath("$[0].source").value("NASA DONKI"));
		mockMvc.perform(post("/api/v1/doctors/me/nasa/sync/donki").with(user("astronaut-test").roles("ASTRONAUT")))
				.andExpect(status().isForbidden());
	}

	@Test
	void astronautVoiceStatusRequiresAstronautRole() throws Exception {
		String path = "/api/v1/astronauts/me/ai/voice/status";
		mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
		mockMvc.perform(get(path).with(user("doctor-test").roles("DOCTOR"))).andExpect(status().isForbidden());
		mockMvc.perform(get(path).with(user("astronaut-test").roles("ASTRONAUT"))).andExpect(status().isOk())
				.andExpect(jsonPath("$.whisper.available").exists())
				.andExpect(jsonPath("$.ffmpeg.available").exists())
				.andExpect(jsonPath("$.ollama.available").exists())
				.andExpect(jsonPath("$.piper.available").exists());
	}

	private long count(String sql) {
		Long result = jdbc.queryForObject(sql, Long.class);
		return result == null ? 0 : result;
	}

}

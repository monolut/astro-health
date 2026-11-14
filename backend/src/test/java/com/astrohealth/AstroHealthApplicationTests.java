package com.astrohealth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class AstroHealthApplicationTests {

	@Autowired
	private JdbcTemplate jdbc;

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

	private long count(String sql) {
		Long result = jdbc.queryForObject(sql, Long.class);
		return result == null ? 0 : result;
	}

}

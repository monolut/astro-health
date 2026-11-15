package com.astrohealth.crew.ai;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.crew.*;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AIContextBuilderTest {
    @Test void contextIncludesRealTrendsAndExplicitMissingMeasurements(){
        Astronaut astronaut=Astronaut.builder().id(4L).fullName("Member").missionName("Artemis").build();
        User user=User.builder().role(UserRole.ASTRONAUT).crewId("crew").astronaut(astronaut).build();
        UserRepository users=mock(UserRepository.class);CrewTaskRepository tasks=mock(CrewTaskRepository.class);CrewMedicalEventRepository events=mock(CrewMedicalEventRepository.class);AstronautQualificationRepository qualifications=mock(AstronautQualificationRepository.class);HealthMetricRepository metrics=mock(HealthMetricRepository.class);
        when(users.findAllByCrewIdAndRoleAndAstronautIsNotNull("crew",UserRole.ASTRONAUT)).thenReturn(List.of(user));when(tasks.findAllByCrewIdOrderByIdAsc("crew")).thenReturn(List.of());when(events.findAllByAstronaut_IdInOrderByCreatedAtDesc(List.of(4L))).thenReturn(List.of());when(qualifications.findAllByAstronaut_IdIn(List.of(4L))).thenReturn(List.of());
        when(metrics.findAllByAstronautIdOrderByMeasuredAtDesc(4L)).thenReturn(List.of(metric(MetricType.HEART_RATE,"90",1),metric(MetricType.HEART_RATE,"80",2),metric(MetricType.HEART_RATE,"60",10)));
        CrewOptimizationContext context=new AIContextBuilder(users,tasks,events,qualifications,metrics,new ObjectMapper()).build("crew");
        HealthSignal heart=context.crew().getFirst().health().get("HEART_RATE");assertEquals(new BigDecimal("90"),heart.latestValue());assertEquals(new BigDecimal("85.00"),heart.sevenDayAverage());assertEquals(new BigDecimal("76.67"),heart.baselineAverage());assertFalse(context.crew().getFirst().health().get("SLEEP_DURATION").fresh());assertTrue(context.crew().getFirst().dataGaps().contains("SLEEP_DURATION unavailable"));assertEquals("Artemis",context.missionName());
    }
    private HealthMetric metric(MetricType type,String value,long days){return HealthMetric.builder().metricType(type).value(new BigDecimal(value)).unit("bpm").measuredAt(Instant.now().minusSeconds(days*86400)).source(MetricSource.MANUAL).build();}
}

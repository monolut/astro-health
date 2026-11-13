package com.astrohealth.alerts.service;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class DoctorAlertSseServiceTest {

    @Test
    void enforcesConnectionLimitAtomicallyAndCleansCompletedConnections() throws Exception {
        DoctorAlertSseService service = new DoctorAlertSseService();
        int attempts = 600;
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(attempts);
        AtomicInteger accepted = new AtomicInteger();
        ExecutorService executor = Executors.newFixedThreadPool(40);

        for (int i = 0; i < attempts; i++) {
            final int id = i;
            executor.submit(() -> {
                try {
                    start.await();
                    service.connect(doctor("crew-" + id));
                    accepted.incrementAndGet();
                } catch (org.springframework.web.server.ResponseStatusException expected) {
                    // The configured capacity was reached.
                } catch (InterruptedException exception) {
                    Thread.currentThread().interrupt();
                } finally {
                    done.countDown();
                }
            });
        }

        start.countDown();
        assertTrue(done.await(10, TimeUnit.SECONDS));
        executor.shutdownNow();
        assertEquals(500, accepted.get());
        assertEquals(500, service.connectionCount());
        service.closeConnections();
        assertEquals(0, service.connectionCount());

    }

    @Test
    void rejectsNonDoctorAndDoctorWithoutCrew() {
        DoctorAlertSseService service = new DoctorAlertSseService();
        assertThrows(AccessDeniedException.class, () -> service.connect(
                User.builder().role(UserRole.ASTRONAUT).crewId("crew").build()));
        assertThrows(AccessDeniedException.class, () -> service.connect(
                User.builder().role(UserRole.DOCTOR).crewId(" ").build()));
        assertEquals(0, service.connectionCount());
    }

    private User doctor(String crewId) {
        return User.builder().role(UserRole.DOCTOR).crewId(crewId).build();
    }
}

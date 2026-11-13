package com.astrohealth.alerts.service;

import com.astrohealth.alerts.event.AlertNotificationEvent;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import jakarta.annotation.PreDestroy;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
public class DoctorAlertSseService {

    private static final long CONNECTION_TIMEOUT_MS = 30 * 60 * 1000L;
    private static final int MAX_CONNECTIONS = 500;

    private final ConcurrentHashMap<UUID, Connection> connections =
            new ConcurrentHashMap<>();

    private final Semaphore connectionSlots =
            new Semaphore(MAX_CONNECTIONS);

    public SseEmitter connect(User doctor) {

        if (doctor == null || doctor.getRole() != UserRole.DOCTOR) {
            throw new AccessDeniedException(
                    "Only doctors can connect"
            );
        }

        String crewId = doctor.getCrewId();

        if (crewId == null || crewId.isBlank()) {
            throw new AccessDeniedException(
                    "Doctor is not assigned to a crew"
            );
        }

        if (!connectionSlots.tryAcquire()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Too many active alert connections"
            );
        }

        SseEmitter emitter = null;
        Connection connection = null;

        try {
            UUID connectionId = UUID.randomUUID();

            emitter = new SseEmitter(CONNECTION_TIMEOUT_MS);
            connection = new Connection(connectionId, crewId, emitter);

            Connection registeredConnection = connection;

            emitter.onCompletion(
                    () -> cleanup(registeredConnection)
            );

            emitter.onTimeout(() -> {
                cleanup(registeredConnection);
                emitterComplete(registeredConnection);
            });

            emitter.onError(error ->
                    cleanup(registeredConnection)
            );

            connections.put(connectionId, connection);

        } catch (RuntimeException | Error exception) {

            if (connection != null) {
                cleanup(connection);
            } else {
                connectionSlots.release();
            }

            if (emitter != null) {
                emitter.completeWithError(exception);
            }

            throw exception;
        }

        try {
            emitter.send(
                    SseEmitter.event()
                            .name("CONNECTED")
                            .reconnectTime(3000)
                            .data("connected", MediaType.TEXT_PLAIN)
            );

        } catch (IOException | IllegalStateException exception) {

            cleanup(connection);
            emitter.completeWithError(exception);
        }

        return emitter;
    }

    public void publish(AlertNotificationEvent event) {

        connections.forEach((id, connection) -> {

            if (!connection.crewId.equals(event.crewId())) {
                return;
            }

            try {
                connection.emitter.send(
                        SseEmitter.event()
                                .name(event.type().name())
                                .id(String.valueOf(event.alert().id()))
                                .data(event.alert())
                );

            } catch (IOException | IllegalStateException exception) {

                cleanup(connection);
                connection.emitter.completeWithError(exception);
            }
        });
    }

    public void heartbeat() {

        connections.forEach((id, connection) -> {

            try {
                connection.emitter.send(
                        SseEmitter.event()
                                .name("HEARTBEAT")
                                .data("keep-alive", MediaType.TEXT_PLAIN)
                );

            } catch (IOException | IllegalStateException exception) {

                cleanup(connection);
                connection.emitter.completeWithError(exception);
            }
        });
    }

    private void cleanup(Connection connection) {

        if (connection.cleaned.compareAndSet(false, true)) {
            connections.remove(connection.id, connection);
            connectionSlots.release();
        }
    }

    private void emitterComplete(Connection connection) {
        connection.emitter.complete();
    }

    public int connectionCount() {
        return connections.size();
    }

    @PreDestroy
    void closeConnections() {

        connections.values().forEach(connection -> {
            cleanup(connection);
            connection.emitter.complete();
        });
    }

    private static class Connection {

        private final UUID id;
        private final String crewId;
        private final SseEmitter emitter;
        private final AtomicBoolean cleaned = new AtomicBoolean(false);

        private Connection(
                UUID id,
                String crewId,
                SseEmitter emitter
        ) {
            this.id = id;
            this.crewId = crewId;
            this.emitter = emitter;
        }
    }
}
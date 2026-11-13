
package com.astrohealth.ai.service;

import com.astrohealth.ai.client.AIProviderClient;
import com.astrohealth.ai.client.GeminiAIClient;
import com.astrohealth.ai.client.OllamaAIClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Slf4j
public class AIModelRouter {

    private static final Set<String> REQUIRED_KEYS = Set.of(
            "what_it_measures",
            "observation",
            "interpretation",
            "context_needed",
            "limitations"
    );

    private final List<AIProviderClient> providers;
    private final ObjectMapper objectMapper;

    public AIModelRouter(
            GeminiAIClient geminiAIClient,
            OllamaAIClient ollamaAIClient,
            ObjectMapper objectMapper
    ) {
        this.providers = List.of(
                geminiAIClient,
                ollamaAIClient
        );

        this.objectMapper = objectMapper;
    }

    public AIResult generate(String prompt) {

        for (AIProviderClient provider : providers) {

            if (!provider.isEnabled()) {
                log.debug(
                        "AI provider {} is disabled",
                        provider.getProviderName()
                );
                continue;
            }

            try {
                String response = provider.generate(prompt);

                validateResponse(response);

                log.info(
                        "AI response generated and validated using {}",
                        provider.getProviderName()
                );

                return new AIResult(
                        provider.getProviderName(),
                        response
                );

            } catch (RuntimeException exception) {

                log.warn(
                        "AI provider {} failed validation or generation: {}",
                        provider.getProviderName(),
                        exception.getMessage()
                );
            }
        }

        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "All AI providers are currently unavailable"
        );
    }

    private void validateResponse(String response) {

        if (response == null || response.isBlank()) {
            throw new IllegalArgumentException(
                    "Empty AI response"
            );
        }

        Map<?, ?> parsed = objectMapper.readValue(
                response,
                Map.class
        );

        if (!parsed.keySet().equals(REQUIRED_KEYS)) {
            throw new IllegalArgumentException(
                    "AI response contains missing or unexpected keys"
            );
        }

        validateString(parsed, "what_it_measures");
        validateString(parsed, "observation");
        validateString(parsed, "interpretation");
        validateString(parsed, "limitations");

        Object contextObject = parsed.get("context_needed");

        if (!(contextObject instanceof List<?> context)) {
            throw new IllegalArgumentException(
                    "context_needed must be an array"
            );
        }

        if (context.size() > 4) {
            throw new IllegalArgumentException(
                    "context_needed contains too many items"
            );
        }

        for (Object item : context) {

            if (!(item instanceof String value) || value.isBlank()) {
                throw new IllegalArgumentException(
                        "context_needed must contain non-empty strings"
                );
            }
        }
    }

    private void validateString(
            Map<?, ?> parsed,
            String fieldName
    ) {
        Object value = parsed.get(fieldName);

        if (!(value instanceof String string) || string.isBlank()) {
            throw new IllegalArgumentException(
                    "Invalid field: " + fieldName
            );
        }
    }

    public record AIResult(
            String provider,
            String content
    ) {}
}

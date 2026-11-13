
package com.astrohealth.ai.client;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class GeminiAIClient implements AIProviderClient {

    private final RestClient restClient;

    @Value("${app.ai.gemini.api-key:}")
    private String apiKey;

    @Value("${app.ai.gemini.model:}")
    private String model;

    @Override
    public boolean isEnabled() {
        return apiKey != null && !apiKey.isBlank()
                && model != null && !model.isBlank();
    }

    @Override
    public String getProviderName() {
        return "GEMINI";
    }

    @Override
    public String generate(String prompt) {

        if (!isEnabled()) {
            throw new IllegalStateException(
                    "Gemini is not configured"
            );
        }

        Map<String, Object> request = Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt)
                                )
                        )
                ),
                "generationConfig", Map.of(
                        "temperature", 0.1,
                        "maxOutputTokens", 800,
                        "responseMimeType", "application/json"
                )
        );

        Map<?, ?> response = restClient.post()
                .uri(uriBuilder -> uriBuilder
                        .scheme("https")
                        .host("generativelanguage.googleapis.com")
                        .path("/v1beta/models/{model}:generateContent")
                        .build(model))
                .header("x-goog-api-key", apiKey)
                .body(request)
                .retrieve()
                .body(Map.class);

        if (response == null) {
            throw new IllegalStateException(
                    "Gemini returned an empty response"
            );
        }

        Object candidatesObject = response.get("candidates");

        if (!(candidatesObject instanceof List<?> candidates)
                || candidates.isEmpty()) {
            throw new IllegalStateException(
                    "Gemini returned no candidates"
            );
        }

        Object candidateObject = candidates.getFirst();

        if (!(candidateObject instanceof Map<?, ?> candidate)) {
            throw new IllegalStateException(
                    "Invalid Gemini candidate"
            );
        }

        Object contentObject = candidate.get("content");

        if (!(contentObject instanceof Map<?, ?> content)) {
            throw new IllegalStateException(
                    "Invalid Gemini content"
            );
        }

        Object partsObject = content.get("parts");

        if (!(partsObject instanceof List<?> parts)) {
            throw new IllegalStateException(
                    "Gemini response has no parts"
            );
        }

        StringBuilder result = new StringBuilder();

        for (Object partObject : parts) {

            if (partObject instanceof Map<?, ?> part) {

                Object textObject = part.get("text");

                if (textObject instanceof String text) {
                    result.append(text);
                }
            }
        }

        if (result.isEmpty()) {
            throw new IllegalStateException(
                    "Gemini returned an empty text response"
            );
        }

        return result.toString().trim();
    }
}

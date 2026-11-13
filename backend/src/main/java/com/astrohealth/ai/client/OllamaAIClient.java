
package com.astrohealth.ai.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Component
public class OllamaAIClient implements AIProviderClient {

    private final RestClient restClient;
    private final String baseUrl;
    private final String model;

    public OllamaAIClient(
            RestClient restClient,
            @Value("${app.ai.ollama.base-url:http://localhost:11434}")
            String baseUrl,
            @Value("${app.ai.ollama.model:qwen3.5:4b}")
            String model
    ) {
        this.restClient = restClient;
        this.baseUrl = baseUrl;
        this.model = model;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public String getProviderName() {
        return "OLLAMA";
    }

    @Override
    public String generate(String prompt) {

        Map<String, Object> requestBody = Map.of(
                "model", model,
                "messages", List.of(
                        Map.of(
                                "role", "user",
                                "content", prompt
                        )
                ),
                "think", false,
                "stream", false,
                "options", Map.of(
                        "temperature", 0.1,
                        "num_predict", 500
                )
        );

        Map<?, ?> response = restClient.post()
                .uri(baseUrl + "/api/chat")
                .body(requestBody)
                .retrieve()
                .body(Map.class);

        if (response == null) {
            throw new IllegalStateException(
                    "Ollama returned an empty response"
            );
        }

        Object messageObject = response.get("message");

        if (!(messageObject instanceof Map<?, ?> message)) {
            throw new IllegalStateException(
                    "Invalid Ollama message"
            );
        }

        Object contentObject = message.get("content");

        if (!(contentObject instanceof String content)
                || content.isBlank()) {
            throw new IllegalStateException(
                    "Ollama returned an empty AI response"
            );
        }

        return content.trim();
    }
}

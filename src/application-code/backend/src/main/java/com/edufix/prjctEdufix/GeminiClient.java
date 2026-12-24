package com.edufix.prjctEdufix;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Вызов Gemini через REST. Сначала основная модель, при любой ошибке (429, таймаут)
 * один повтор на запасной (Flash-Lite).
 */
@Component
public class GeminiClient {

    private final RestClient http = RestClient.create();

    @Value("${gemini.key:}")
    String key;

    @Value("${gemini.model}")
    String model;

    @Value("${gemini.fallback-model}")
    String fallback;

    public String ask(String prompt, String imageBase64, String mime) {
        if (key == null || key.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_API_KEY не задан");
        }
        try {
            return call(model, prompt, imageBase64, mime);
        } catch (RuntimeException e) {
            return call(fallback, prompt, imageBase64, mime);
        }
    }

    @SuppressWarnings("unchecked")
    private String call(String m, String prompt, String imageBase64, String mime) {
        List<Object> parts = new ArrayList<>();
        parts.add(Map.of("text", prompt));
        if (imageBase64 != null && !imageBase64.isBlank()) {
            parts.add(Map.of("inline_data", Map.of(
                    "mime_type", mime == null ? "image/png" : mime,
                    "data", imageBase64)));
        }
        Map<String, Object> body = Map.of("contents", List.of(Map.of("parts", parts)));

        Map<String, Object> r = http.post()
                .uri("https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={k}", m, key)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);

        List<Map<String, Object>> cands = (List<Map<String, Object>>) r.get("candidates");
        Map<String, Object> content = (Map<String, Object>) cands.get(0).get("content");
        List<Map<String, Object>> ps = (List<Map<String, Object>>) content.get("parts");
        return (String) ps.get(0).get("text");
    }
}

package com.edufix.prjctEdufix;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Вызов Gemini через REST. Сначала основная модель, при 429, 5xx или таймауте
 * один повтор на запасной: у неё отдельная бесплатная квота.
 *
 * Каждый вызов пишет в лог одну строку с моделью, временем и исходом, без текста задачи.
 * По этим строкам CloudWatch считает метрики AiRequests и AiErrors.
 */
@Component
public class GeminiClient {

    /** Режимы генерации. Температуру не передаём: для Gemini 3 Google советует оставить 1.0. */
    public enum Mode {
        RECOGNIZE("minimal", 1024),
        HINT("low", 2048),
        SOLUTION("medium", 8192);

        final String thinkingLevel;
        final int maxOutputTokens;

        Mode(String thinkingLevel, int maxOutputTokens) {
            this.thinkingLevel = thinkingLevel;
            this.maxOutputTokens = maxOutputTokens;
        }
    }

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);

    private final GeminiKey keys;
    private final String model;
    private final String fallback;
    private final RestClient http;

    public GeminiClient(GeminiKey keys,
                        @Value("${gemini.model}") String model,
                        @Value("${gemini.fallback-model}") String fallback,
                        @Value("${gemini.base-url:https://generativelanguage.googleapis.com}") String baseUrl,
                        @Value("${gemini.connect-timeout:3s}") Duration connectTimeout,
                        @Value("${gemini.read-timeout:12s}") Duration readTimeout) {
        this.keys = keys;
        this.model = model;
        this.fallback = fallback;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(connectTimeout).build());
        factory.setReadTimeout(readTimeout);
        this.http = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public String ask(Mode mode, String system, String prompt, String imageBase64, String mime) {
        String key = keys.get();
        if (key.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Ключ Gemini не задан на сервере");
        }
        Map<String, Object> body = body(mode, system, prompt, imageBase64, mime);
        try {
            return call(model, key, mode, body);
        } catch (RestClientException e) {
            if (!worthRetry(e)) throw unavailable(e);
        }
        try {
            return call(fallback, key, mode, body);
        } catch (RestClientException e) {
            throw unavailable(e);
        }
    }

    private String call(String m, String key, Mode mode, Map<String, Object> body) {
        long start = System.nanoTime();
        String outcome = "error";
        String status = "-";
        try {
            Map<?, ?> answer = http.post()
                    .uri("/v1beta/models/{m}:generateContent", m)
                    .header("x-goog-api-key", key)   // не в адресе: адреса попадают в логи
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            String text = text(answer);
            status = "200";
            if (text.isBlank()) throw new RestClientException("пустой ответ модели");
            outcome = "ok";
            return text;
        } catch (RestClientResponseException e) {
            status = String.valueOf(e.getStatusCode().value());
            throw e;
        } finally {
            log.info("gemini_call model={} mode={} prompt={} outcome={} status={} ms={}",
                    m, mode, Prompts.VERSION, outcome, status, (System.nanoTime() - start) / 1_000_000);
        }
    }

    private static Map<String, Object> body(Mode mode, String system, String prompt, String imageBase64, String mime) {
        List<Object> parts = new ArrayList<>();
        parts.add(Map.of("text", prompt));
        if (imageBase64 != null && !imageBase64.isBlank()) {
            parts.add(Map.of("inlineData", Map.of("mimeType", mime, "data", imageBase64)));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", system))));
        body.put("contents", List.of(Map.of("role", "user", "parts", parts)));
        body.put("generationConfig", Map.of(
                "maxOutputTokens", mode.maxOutputTokens,
                "thinkingConfig", Map.of("thinkingLevel", mode.thinkingLevel)));
        return body;
    }

    /** Склеивает текстовые части первого кандидата. Нет кандидата или частей: пустая строка. */
    private static String text(Map<?, ?> answer) {
        StringBuilder sb = new StringBuilder();
        if (answer != null && answer.get("candidates") instanceof List<?> candidates && !candidates.isEmpty()
                && candidates.get(0) instanceof Map<?, ?> first
                && first.get("content") instanceof Map<?, ?> content
                && content.get("parts") instanceof List<?> parts) {
            for (Object part : parts) {
                if (part instanceof Map<?, ?> p && p.get("text") instanceof String t) sb.append(t);
            }
        }
        return sb.toString().trim();
    }

    /** 400, 401, 403: неверны запрос или ключ, вторая модель ответит тем же. */
    private boolean worthRetry(RestClientException e) {
        if (e instanceof RestClientResponseException r) {
            int code = r.getStatusCode().value();
            if (code == 400 || code == 401 || code == 403) keys.forget();   // на неверный ключ Google отвечает 400
            return code == 404 || code == 429 || code >= 500;
        }
        return true;
    }

    private static ResponseStatusException unavailable(RestClientException e) {
        boolean quota = e instanceof RestClientResponseException r && r.getStatusCode().value() == 429;
        return quota
                ? new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Лимит бесплатных запросов к ИИ исчерпан. Попробуйте через минуту.")
                : new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "ИИ-сервис не ответил. Попробуйте ещё раз.");
    }
}

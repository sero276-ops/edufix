package com.edufix.prjctEdufix;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.services.ssm.SsmClient;
import software.amazon.awssdk.services.ssm.model.GetParameterRequest;

import java.time.Duration;
import java.time.Instant;

/**
 * Где взять ключ Gemini: локально из переменной GEMINI_API_KEY, в AWS из SSM Parameter Store.
 * В коде, в переменных Lambda и в terraform.tfstate ключа нет.
 */
@Component
public class GeminiKey {

    private static final Duration TTL = Duration.ofMinutes(10);

    private final String localKey;
    private final String parameter;
    private String cached;
    private Instant loadedAt;

    public GeminiKey(@Value("${gemini.key:}") String localKey,
                     @Value("${gemini.key-parameter:}") String parameter) {
        this.localKey = localKey.trim();
        this.parameter = parameter.trim();
    }

    /** Пустая строка, если ключ нигде не задан. */
    public synchronized String get() {
        if (!localKey.isEmpty()) return localKey;
        if (parameter.isEmpty()) return "";
        if (cached == null || loadedAt.plus(TTL).isBefore(Instant.now())) {
            cached = load();
            loadedAt = Instant.now();
        }
        return cached;
    }

    /** Ключ сменили в Parameter Store: при следующем обращении прочитать заново. */
    public synchronized void forget() {
        cached = null;
    }

    private String load() {
        // dualstack: из приватной подсети Lambda выходит в интернет только по IPv6
        try (SsmClient ssm = SsmClient.builder()
                .httpClientBuilder(UrlConnectionHttpClient.builder())
                .dualstackEnabled(true)
                .build()) {
            GetParameterRequest request = GetParameterRequest.builder()
                    .name(parameter)
                    .withDecryption(true)
                    .build();
            return ssm.getParameter(request).parameter().value().trim();
        }
    }
}

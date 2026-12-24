package com.edufix.prjctEdufix;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Определяет текущего пользователя:
 *  1) JWT от службы входа: берём sub из токена;
 *  2) заголовок X-Guest-Id: случайный UUID, который браузер создал при первом входе;
 *  3) ничего нет: demo-user (curl и локальная отладка).
 * Пользователь автоматически создаётся в таблице users при первом обращении.
 */
@Component
public class CurrentUser {

    static final String GUEST_HEADER = "X-Guest-Id";

    private final JdbcClient jdbc;
    private final DbRetry retry;
    private final HttpServletRequest request;   // прокси Spring: внутри всегда текущий запрос

    public CurrentUser(JdbcClient jdbc, DbRetry retry, HttpServletRequest request) {
        this.jdbc = jdbc;
        this.retry = retry;
        this.request = request;
    }

    public UUID id() {
        String sub = subject();
        return jdbc.sql("SELECT id FROM users WHERE external_id = :s")
                .param("s", sub)
                .query(UUID.class)
                .optional()
                .orElseGet(() -> create(sub));
    }

    private String subject() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a != null && a.getPrincipal() instanceof Jwt jwt) {
            return jwt.getSubject();
        }
        String guest = request.getHeader(GUEST_HEADER);
        if (guest != null) {
            try {
                return "guest:" + UUID.fromString(guest.trim());
            } catch (IllegalArgumentException ignored) {
                // не UUID: не доверяем и считаем пользователя демо-гостем
            }
        }
        return "demo-user";
    }

    /** id считаем из sub, поэтому два одновременных первых запроса не создадут двух пользователей. */
    private UUID create(String sub) {
        UUID id = UUID.nameUUIDFromBytes(sub.getBytes(StandardCharsets.UTF_8));
        retry.run(() -> jdbc.sql("INSERT INTO users(id, external_id, name) VALUES (:id, :s, :s) ON CONFLICT (id) DO NOTHING")
                .param("id", id)
                .param("s", sub)
                .update());
        return id;
    }
}

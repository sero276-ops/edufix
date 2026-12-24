package com.edufix.prjctEdufix;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Определяет текущего пользователя.
 * Если есть JWT от Cognito, берём sub из токена. Если токена нет (auth выключен), это demo-user.
 * Пользователь автоматически создаётся в таблице users при первом обращении.
 */
@Component
public class CurrentUser {

    private final JdbcClient jdbc;

    public CurrentUser(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public UUID id() {
        String sub = "demo-user";
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a != null && a.getPrincipal() instanceof Jwt jwt) {
            sub = jwt.getSubject();
        }
        final String s = sub;
        return jdbc.sql("SELECT id FROM users WHERE cognito_sub = :s")
                .param("s", s)
                .query(UUID.class)
                .optional()
                .orElseGet(() -> {
                    UUID id = UUID.randomUUID();
                    jdbc.sql("INSERT INTO users(id, cognito_sub, name) VALUES (:id, :s, :s)")
                            .param("id", id)
                            .param("s", s)
                            .update();
                    return id;
                });
    }
}

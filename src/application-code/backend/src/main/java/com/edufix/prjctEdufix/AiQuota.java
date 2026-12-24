package com.edufix.prjctEdufix;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/**
 * Дневная квота на обращения к ИИ: отдельно на пользователя и на весь сервис.
 * Без неё один посетитель за несколько минут исчерпал бы бесплатный лимит Gemini за всех.
 */
@Component
public class AiQuota {

    private static final Logger log = LoggerFactory.getLogger(AiQuota.class);

    private final JdbcClient jdbc;
    private final DbRetry retry;
    private final int perUser;
    private final int total;

    public AiQuota(JdbcClient jdbc, DbRetry retry,
                   @Value("${app.ai.daily-limit-per-user:40}") int perUser,
                   @Value("${app.ai.daily-limit-total:400}") int total) {
        this.jdbc = jdbc;
        this.retry = retry;
        this.perUser = perUser;
        this.total = total;
    }

    /** Списывает одно обращение или отвечает 429, если лимит уже выбран. */
    public void take(UUID userId) {
        long all = jdbc.sql("SELECT COALESCE(SUM(calls), 0) FROM ai_usage WHERE day = CURRENT_DATE")
                .query(Long.class)
                .single();
        if (all >= total) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Дневной лимит ИИ для всего сервиса исчерпан. Он обновится завтра.");
        }
        int updated = retry.run(() -> jdbc.sql("""
                        INSERT INTO ai_usage(user_id, day, calls) VALUES (:u, CURRENT_DATE, 1)
                        ON CONFLICT (user_id, day) DO UPDATE SET calls = ai_usage.calls + 1
                        WHERE ai_usage.calls < :limit
                        """)
                .param("u", userId)
                .param("limit", perUser)
                .update());
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Вы использовали все подсказки на сегодня (" + perUser + "). Продолжим завтра.");
        }
        warn(all + 1);
    }

    /** Строка в логе, по которой приходит оповещение. Пишем пять раз: при одновременных запросах ровно 80% можно проскочить. */
    private void warn(long used) {
        long from = Math.round(total * 0.8);
        if (used >= from && used < from + 5) {
            log.warn("ai_quota_80 used={} limit={}", used, total);
        }
    }
}

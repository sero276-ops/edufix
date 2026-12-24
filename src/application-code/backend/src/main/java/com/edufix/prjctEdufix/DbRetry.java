package com.edufix.prjctEdufix;

import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.stereotype.Component;

import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;

/**
 * Если две транзакции ждут друг друга, PostgreSQL отменяет одну из них (ошибка 40P01), и её нужно
 * повторить. Бывает редко: только при одновременных действиях с одной попыткой.
 */
@Component
public class DbRetry {

    private static final int ATTEMPTS = 4;

    public <T> T run(Supplier<T> action) {
        for (int attempt = 1; ; attempt++) {
            try {
                return action.get();
            } catch (ConcurrencyFailureException e) {
                if (attempt == ATTEMPTS) throw e;
                pause((50L << attempt) + ThreadLocalRandom.current().nextLong(50));
            }
        }
    }

    private static void pause(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

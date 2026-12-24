package com.edufix.prjctEdufix;

import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.stereotype.Component;

import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;

/**
 * Aurora DSQL не ставит блокировки: если две транзакции меняют одну строку, вторая при фиксации
 * получает ошибку 40001 и её нужно повторить. На обычном PostgreSQL повтор почти никогда не нужен.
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

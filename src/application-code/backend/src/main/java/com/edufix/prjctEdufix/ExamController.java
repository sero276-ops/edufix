package com.edufix.prjctEdufix;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Прокторинг тестов. Браузер только сообщает, решает сервер.
 *  GET  /api/tests
 *  POST /api/tests/{id}/start
 *  POST /api/attempts/{id}/heartbeat   каждые 10 секунд
 *  POST /api/attempts/{id}/annul       сюда бьёт sendBeacon при закрытии вкладки
 *  GET  /api/attempts/{id}
 *  POST /api/attempts/{id}/submit
 */
@RestController
@RequestMapping("/api")
public class ExamController {

    record SubmitReq(Map<String, String> answers) {}

    private final JdbcClient jdbc;
    private final CurrentUser me;

    public ExamController(JdbcClient jdbc, CurrentUser me) {
        this.jdbc = jdbc;
        this.me = me;
    }

    @GetMapping("/tests")
    public List<Map<String, Object>> tests() {
        return jdbc.sql("SELECT id, title, topic, time_limit_s, strict_mode FROM tests")
                .query()
                .listOfRows();
    }

    @PostMapping("/tests/{id}/start")
    public Map<String, Object> start(@PathVariable UUID id) {
        UUID attempt = UUID.randomUUID();
        jdbc.sql("INSERT INTO attempts(id, user_id, test_id) VALUES (:a, :u, :t)")
                .param("a", attempt)
                .param("u", me.id())
                .param("t", id)
                .update();
        List<Map<String, Object>> questions = jdbc.sql("SELECT id, latex, points FROM questions WHERE test_id = :t")
                .param("t", id)
                .query()
                .listOfRows();
        return Map.of("attemptId", attempt, "questions", questions);
    }

    @PostMapping("/attempts/{id}/heartbeat")
    public Map<String, Object> heartbeat(@PathVariable UUID id) {
        refresh(id);
        jdbc.sql("UPDATE attempts SET last_heartbeat = now() WHERE id = :id AND status = 'IN_PROGRESS'")
                .param("id", id)
                .update();
        return status(id);
    }

    @PostMapping("/attempts/{id}/annul")
    public Map<String, Object> annul(@PathVariable UUID id) {
        status(id); // проверка, что попытка существует и принадлежит пользователю
        jdbc.sql("UPDATE attempts SET status = 'ANNULLED' WHERE id = :id AND status = 'IN_PROGRESS'")
                .param("id", id)
                .update();
        return status(id);
    }

    @GetMapping("/attempts/{id}")
    public Map<String, Object> get(@PathVariable UUID id) {
        refresh(id);
        return status(id);
    }

    @PostMapping("/attempts/{id}/submit")
    public Map<String, Object> submit(@PathVariable UUID id, @RequestBody SubmitReq req) {
        refresh(id);
        Map<String, Object> st = status(id);
        if (!"IN_PROGRESS".equals(st.get("status"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Попытка уже " + st.get("status"));
        }
        List<Map<String, Object>> qs = jdbc.sql("SELECT id, answer, points FROM questions WHERE test_id = :t")
                .param("t", st.get("test_id"))
                .query()
                .listOfRows();
        Map<String, String> given = req.answers() == null ? Map.of() : req.answers();
        double score = 0;
        for (Map<String, Object> q : qs) {
            UUID qid = (UUID) q.get("id");
            String value = given.getOrDefault(qid.toString(), "");
            boolean ok = norm(value).equals(norm((String) q.get("answer")));
            if (ok) score += ((Number) q.get("points")).doubleValue();
            jdbc.sql("INSERT INTO answers(id, attempt_id, question_id, value, is_correct) VALUES (:i, :a, :q, :v, :c)")
                    .param("i", UUID.randomUUID())
                    .param("a", id)
                    .param("q", qid)
                    .param("v", value)
                    .param("c", ok)
                    .update();
        }
        jdbc.sql("UPDATE attempts SET status = 'SUBMITTED', score = :s WHERE id = :id")
                .param("s", score)
                .param("id", id)
                .update();
        return status(id);
    }

    /** Правила сервера: нет heartbeat 30 с -> ANNULLED, время вышло -> EXPIRED. */
    private void refresh(UUID id) {
        jdbc.sql("""
                UPDATE attempts SET status = 'ANNULLED'
                WHERE id = :id AND status = 'IN_PROGRESS'
                  AND last_heartbeat < now() - interval '30 seconds'
                """).param("id", id).update();
        jdbc.sql("""
                UPDATE attempts SET status = 'EXPIRED'
                WHERE id = :id AND status = 'IN_PROGRESS'
                  AND started_at + (SELECT make_interval(secs => time_limit_s)
                                    FROM tests WHERE tests.id = attempts.test_id) < now()
                """).param("id", id).update();
    }

    private Map<String, Object> status(UUID id) {
        return jdbc.sql("SELECT id, test_id, status, score FROM attempts WHERE id = :id AND user_id = :u")
                .param("id", id)
                .param("u", me.id())
                .query()
                .listOfRows()
                .stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Попытка не найдена"));
    }

    private String norm(String s) {
        return s == null ? "" : s.trim().toLowerCase().replace(" ", "");
    }
}

package com.edufix.prjctEdufix;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/** Ошибки по темам: JOIN + GROUP BY, ради чего мы ушли с DynamoDB. */
@RestController
@RequestMapping("/api/progress")
public class ProgressController {

    private final JdbcClient jdbc;
    private final CurrentUser me;

    public ProgressController(JdbcClient jdbc, CurrentUser me) {
        this.jdbc = jdbc;
        this.me = me;
    }

    @GetMapping("/errors-by-topic")
    public List<Map<String, Object>> errorsByTopic() {
        return jdbc.sql("""
                SELECT t.topic,
                       COUNT(*) AS total,
                       SUM(CASE WHEN a.is_correct THEN 0 ELSE 1 END) AS errors
                FROM answers a
                JOIN attempts att ON att.id = a.attempt_id
                JOIN questions q ON q.id = a.question_id
                JOIN tests t ON t.id = q.test_id
                WHERE att.user_id = :u
                GROUP BY t.topic
                """)
                .param("u", me.id())
                .query()
                .listOfRows();
    }
}

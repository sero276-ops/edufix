package com.edufix.prjctEdufix;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

/**
 * Draw-to-Solve и репетитор:
 *  POST /api/problems/recognize  картинка -> Gemini -> LaTeX + тема -> сохраняем
 *  POST /api/problems            задача текстом (для демо без канваса)
 *  GET  /api/problems/{id}       получить задачу
 *  POST /api/problems/{id}/hints?level=1..3  подсказка / следующий шаг / полное решение
 */
@RestController
@RequestMapping("/api/problems")
public class ProblemController {

    record RecognizeReq(String imageBase64, String mimeType) {}

    record CreateReq(String latex, String topic) {}

    private final JdbcClient jdbc;
    private final GeminiClient gemini;
    private final CurrentUser me;

    public ProblemController(JdbcClient jdbc, GeminiClient gemini, CurrentUser me) {
        this.jdbc = jdbc;
        this.gemini = gemini;
        this.me = me;
    }

    @PostMapping("/recognize")
    public Map<String, Object> recognize(@RequestBody RecognizeReq req) {
        String prompt = """
                Распознай математическую задачу на картинке. Ответь строго двумя строками:
                LATEX: <задача в LaTeX>
                TOPIC: <одно из: linear_equations, quadratic_equations, integrals, derivatives, other>
                """;
        String text = gemini.ask(prompt, req.imageBase64(), req.mimeType());
        String latex = null;
        String topic = "other";
        for (String line : text.split("\n")) {
            String l = line.trim();
            if (l.startsWith("LATEX:")) latex = l.substring(6).trim();
            if (l.startsWith("TOPIC:")) topic = l.substring(6).trim();
        }
        if (latex == null || latex.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Не удалось распознать, нарисуйте ещё раз");
        }
        return save(latex, topic);
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody CreateReq req) {
        if (req.latex() == null || req.latex().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "latex пустой");
        }
        return save(req.latex(), req.topic() == null ? "other" : req.topic());
    }

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable UUID id) {
        return jdbc.sql("SELECT id, latex, topic, status FROM problems WHERE id = :id AND user_id = :u")
                .param("id", id)
                .param("u", me.id())
                .query()
                .listOfRows()
                .stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Задача не найдена"));
    }

    @PostMapping("/{id}/hints")
    public Map<String, Object> hint(@PathVariable UUID id, @RequestParam int level) {
        if (level < 1 || level > 3) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "level должен быть 1..3");
        }
        Map<String, Object> p = get(id);
        String task = switch (level) {
            case 1 -> "Дай только короткую наводящую подсказку-вопрос, без решения и без ответа.";
            case 2 -> "Покажи только следующий один шаг решения, без финального ответа.";
            default -> "Дай полное пошаговое решение с объяснением каждого шага и финальным ответом.";
        };
        String text = gemini.ask("Ты репетитор по математике. Задача (LaTeX): " + p.get("latex")
                + "\n" + task + "\nОтвечай по-русски, кратко.", null, null);
        jdbc.sql("INSERT INTO hints(id, problem_id, level, content, verified) VALUES (:i, :p, :l, :c, false)")
                .param("i", UUID.randomUUID())
                .param("p", id)
                .param("l", level)
                .param("c", text)
                .update();
        // verified=false: SymPy-проверка ещё не подключена, в интерфейсе это "unverified"
        return Map.of("level", level, "content", text, "verified", false);
    }

    private Map<String, Object> save(String latex, String topic) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO problems(id, user_id, latex, topic, status) VALUES (:id, :u, :l, :t, 'NEW')")
                .param("id", id)
                .param("u", me.id())
                .param("l", latex)
                .param("t", topic)
                .update();
        return Map.of("id", id, "latex", latex, "topic", topic);
    }
}

package com.edufix.prjctEdufix;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Set;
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

    private static final Set<String> TOPICS =
            Set.of("linear_equations", "quadratic_equations", "integrals", "derivatives", "other");
    private static final Set<String> IMAGE_TYPES = Set.of("image/png", "image/jpeg", "image/webp");
    private static final int MAX_IMAGE_CHARS = 1_400_000;   // около 1 МБ картинки в base64
    private static final int MAX_LATEX_CHARS = 1_000;

    private final JdbcClient jdbc;
    private final GeminiClient gemini;
    private final AiQuota quota;
    private final CurrentUser me;

    public ProblemController(JdbcClient jdbc, GeminiClient gemini, AiQuota quota, CurrentUser me) {
        this.jdbc = jdbc;
        this.gemini = gemini;
        this.quota = quota;
        this.me = me;
    }

    @PostMapping("/recognize")
    public Map<String, Object> recognize(@RequestBody RecognizeReq req) {
        if (req.imageBase64() == null || req.imageBase64().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Картинка пустая");
        }
        if (req.imageBase64().length() > MAX_IMAGE_CHARS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Картинка больше 1 МБ");
        }
        String mime = req.mimeType() == null ? "image/png" : req.mimeType();
        if (!IMAGE_TYPES.contains(mime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Поддерживаются PNG, JPEG и WebP");
        }
        UUID user = me.id();
        quota.take(user);
        String text = gemini.ask(GeminiClient.Mode.RECOGNIZE, Prompts.RECOGNIZE,
                "Распознай математическую задачу на картинке.", req.imageBase64(), mime);
        String latex = null;
        String topic = "other";
        for (String line : text.split("\n")) {
            String l = line.trim();
            if (l.startsWith("LATEX:")) latex = l.substring(6).trim();
            if (l.startsWith("TOPIC:")) topic = l.substring(6).trim();
        }
        if (latex == null || latex.isBlank() || latex.equals("NONE")) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Не удалось распознать, нарисуйте ещё раз");
        }
        return save(user, latex, topic);
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody CreateReq req) {
        if (req.latex() == null || req.latex().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "latex пустой");
        }
        if (req.latex().length() > MAX_LATEX_CHARS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Задача длиннее " + MAX_LATEX_CHARS + " символов");
        }
        return save(me.id(), req.latex().trim(), req.topic());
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
        Map<String, Object> p = get(id);   // 404, если задача чужая
        quota.take(me.id());
        List<String> shownSteps = level == 2 ? steps(id) : List.of();
        String text = gemini.ask(
                level == 3 ? GeminiClient.Mode.SOLUTION : GeminiClient.Mode.HINT,
                Prompts.TUTOR,
                Prompts.tutorRequest((String) p.get("latex"), level, shownSteps),
                null, null);
        jdbc.sql("INSERT INTO hints(id, problem_id, level, content, verified, created_at) "
                        + "VALUES (:i, :p, :l, :c, false, now())")
                .param("i", UUID.randomUUID())
                .param("p", id)
                .param("l", level)
                .param("c", text)
                .update();
        // verified=false: SymPy-проверка ещё не подключена, в интерфейсе это "Не проверено"
        return Map.of("level", level, "content", text, "verified", false);
    }

    /** Уже показанные шаги: чтобы повторный «следующий шаг» продолжал решение, а не повторял его. */
    private List<String> steps(UUID problemId) {
        return jdbc.sql("SELECT content FROM hints WHERE problem_id = :p AND level = 2 ORDER BY created_at")
                .param("p", problemId)
                .query(String.class)
                .list();
    }

    private Map<String, Object> save(UUID user, String latex, String topic) {
        UUID id = UUID.randomUUID();
        String known = topic != null && TOPICS.contains(topic) ? topic : "other";
        jdbc.sql("INSERT INTO problems(id, user_id, latex, topic, status) VALUES (:id, :u, :l, :t, 'NEW')")
                .param("id", id)
                .param("u", user)
                .param("l", latex)
                .param("t", known)
                .update();
        return Map.of("id", id, "latex", latex, "topic", known);
    }
}

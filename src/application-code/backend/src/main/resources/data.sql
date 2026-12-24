INSERT INTO tests(id, title, topic, time_limit_s, strict_mode)
VALUES ('11111111-1111-1111-1111-111111111111', 'Linear equations quiz', 'linear_equations', 300, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO questions(id, test_id, latex, answer, points) VALUES
 ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2x + 5 = 17, x = ?', '6', 1),
 ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '3x - 9 = 0, x = ?', '3', 1),
 ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'x/2 = 7, x = ?', '14', 1)
ON CONFLICT (id) DO NOTHING;

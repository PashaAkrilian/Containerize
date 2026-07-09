-- Stretch goal 8: seed 200k dummy rows to make the index comparison visible.
-- Run with:
--   docker compose exec -T db psql -U app -d todos < db/seed.sql
INSERT INTO todos (title, done)
SELECT 'todo-' || g, (g % 2 = 0)
FROM generate_series(1, 200000) AS g;

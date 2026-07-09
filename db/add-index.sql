-- Stretch goal 8: the one index. Run AFTER capturing the "before"
-- EXPLAIN ANALYZE, so the comparison is honest:
--   docker compose exec -T db psql -U app -d todos < db/add-index.sql
CREATE INDEX IF NOT EXISTS idx_todos_title ON todos (title);

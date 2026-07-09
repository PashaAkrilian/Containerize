-- Runs automatically on the FIRST container start (empty volume) via
-- /docker-entrypoint-initdb.d. On later starts the data is already in
-- the volume and this script is skipped.
CREATE TABLE IF NOT EXISTS todos (
    id         BIGSERIAL PRIMARY KEY,
    title      TEXT        NOT NULL,
    done       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

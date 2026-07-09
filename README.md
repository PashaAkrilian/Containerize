# Containerize Your Stack (FlyRank BE-04)

A Todo API where the storage layer is **swappable**: the same service and routes
run against an in-memory store *or* Postgres. Postgres runs in Docker with a
named volume, and the whole stack (app + Postgres + Redis) starts with one command.

## How to run

```bash
cp .env.example .env   # then set a real POSTGRES_PASSWORD (and mirror it in DATABASE_URL)
docker compose up -d --build
```

That's it. The app waits for Postgres to pass its healthcheck, the schema in
[db/init/01-schema.sql](db/init/01-schema.sql) is applied automatically on first
start, and the API is available on <http://localhost:3000>.

```bash
curl http://localhost:3000/api/health
# {"status":"ok"}
```

Stop with `docker compose down` (data is kept — see below) or
`docker compose down -v` (data deleted, volume removed).

## Endpoints

| Method | Path              | Description                          |
| ------ | ----------------- | ------------------------------------ |
| GET    | `/api/health`     | Liveness check                       |
| GET    | `/api/todos`      | List all todos                       |
| POST   | `/api/todos`      | Create — body: `{"title": "..."}`    |
| GET    | `/api/todos/:id`  | Get one                              |
| PATCH  | `/api/todos/:id`  | Update — body: `{"title"?, "done"?}` |
| DELETE | `/api/todos/:id`  | Delete                               |
| GET    | `/api/redis/ping` | Stretch: app → Redis round trip      |

## Architecture: why the service and routes did not change

```
src/app.js          HTTP routes        — knows nothing about storage
src/service.js      business logic     — depends on the repository INTERFACE only
src/repositories/
  memory.js         InMemoryTodoRepository   (what A2 used)
  postgres.js       PostgresTodoRepository   (new in BE-04)
src/index.js        composition root   — the ONE place that picks a repository
```

Both repositories expose **identical async method signatures**:
`list()`, `get(id)`, `create({title})`, `update(id, patch)`, `remove(id)`.
The service calls those five methods and nothing else, so swapping storage is
literally one branch in [src/index.js](src/index.js#L14-L23), driven by the
`STORAGE` env var (`postgres` | `memory`). **Zero lines changed in
`app.js` or `service.js`** — that is the layering A2 promised, proven.

Verified both ways on 2026-07-10: the same `POST /api/todos` + `GET /api/todos`
calls return identical response shapes with `STORAGE=memory` and
`STORAGE=postgres` (pg's BIGINT-as-string quirk is normalized in the
repository so even the `id` type matches).

## Configuration (.env)

- `.env` holds the real credentials and is **gitignored** (verified with
  `git check-ignore .env`).
- `.env.example` is committed and documents every variable.
- Inside the compose network the app reaches Postgres at `db:5432` and Redis at
  `redis:6379` — **service names from docker-compose.yml, not localhost**.

## Persistence proof (actual test run, 2026-07-10)

Three rows were created through the API, one was patched to `done: true`, then:

**Test A — `docker compose restart`** (app + db + redis all restarted):

```bash
curl -s http://localhost:3000/api/todos
[{"id":1,"title":"buy milk","done":false,...},
 {"id":2,"title":"write BE-04 README","done":false,...},
 {"id":3,"title":"prove persistence","done":true,...}]
```

**Test B — `docker compose down` then `docker compose up -d`** (containers
*destroyed and recreated*; `docker ps` confirmed 0 containers in between):

```bash
curl -s http://localhost:3000/api/todos
[{"id":1,"title":"buy milk","done":false,...},
 {"id":2,"title":"write BE-04 README","done":false,...},
 {"id":3,"title":"prove persistence","done":true,...}]
```

All rows survived both tests, including the mutation. This works because the
database files live in the named volume `todos_pgdata`, which outlives the
containers. Only `docker compose down -v` deletes it.

## Stretch 1: Redis

Redis is in the compose file and the app pings it through a real client:

```bash
curl -s http://localhost:3000/api/redis/ping
# {"redis":"PONG"}
```

Redis is optional at runtime — without `REDIS_URL` the app still starts and the
endpoint returns 503 instead of crashing.

## Stretch 2: index + EXPLAIN ANALYZE (actual run, 200,000 seeded rows)

```bash
docker compose exec -T db psql -U app -d todos < db/seed.sql       # seed 200k rows
docker compose exec -T db psql -U app -d todos \
  -c "EXPLAIN ANALYZE SELECT * FROM todos WHERE title = 'todo-123456';"
docker compose exec -T db psql -U app -d todos < db/add-index.sql  # add the index
# ... then the same EXPLAIN ANALYZE again
```

**Before the index** — sequential scan, every row inspected:

```
Seq Scan on todos  (cost=0.00..3420.07 rows=780 width=49) (actual time=17.409..29.418 rows=1 loops=1)
  Filter: (title = 'todo-123456'::text)
  Rows Removed by Filter: 200002
Execution Time: 29.465 ms
```

**After `CREATE INDEX idx_todos_title ON todos (title)`**:

```
Bitmap Heap Scan on todos  (cost=24.17..1427.70 rows=1000 width=49) (actual time=0.071..0.072 rows=1 loops=1)
  ->  Bitmap Index Scan on idx_todos_title (actual time=0.045..0.046 rows=1 loops=1)
        Index Cond: (title = 'todo-123456'::text)
Execution Time: 0.138 ms
```

**29.465 ms → 0.138 ms, ~213× faster.** The planner switched from scanning all
200k rows (`Rows Removed by Filter: 200002`) to jumping straight to the match
via the index. (The seed rows were deleted afterwards to keep the demo data clean.)

## Assumptions made

- Node.js 22 + Express + `pg` (consistent with the Node-based BE-01 service).
- Entity: todos — `id BIGSERIAL, title TEXT, done BOOLEAN, created_at TIMESTAMPTZ`.
- Ports: app `3000`, Postgres `5432`, Redis `6379` (all published to the host
  for easy inspection; only 3000 is strictly needed).
- Database `todos`, user `app`; images `postgres:17-alpine`, `redis:7-alpine`,
  `node:22-alpine`.

## Publishing to GitHub

```bash
git init                      # already done locally
git add .
git commit -m "Containerize stack: Postgres repository + docker compose (BE-04)"
git branch -M main
git remote add origin https://github.com/<your-username>/todos-containerized-stack.git
git push -u origin main
```

`.env` will not be pushed — it is gitignored; only `.env.example` is committed.

// Composition root. This is the ONE place that decides which storage
// backend the service uses — swapping storage changes only this file
// (in practice: only the STORAGE env var).
const { createClient } = require("redis");
const { InMemoryTodoRepository } = require("./repositories/memory");
const { PostgresTodoRepository } = require("./repositories/postgres");
const { TodoService } = require("./service");
const { createApp } = require("./app");

const PORT = Number(process.env.PORT ?? 3000);
const STORAGE = process.env.STORAGE ?? "postgres";

let repository;
if (STORAGE === "postgres") {
  if (!process.env.DATABASE_URL) {
    console.error("STORAGE=postgres but DATABASE_URL is not set. See .env.example.");
    process.exit(1);
  }
  repository = new PostgresTodoRepository(process.env.DATABASE_URL);
} else {
  repository = new InMemoryTodoRepository();
}

// Redis is optional (stretch goal): the app runs fine without it.
let redis = null;
if (process.env.REDIS_URL) {
  redis = createClient({ url: process.env.REDIS_URL });
  redis.on("error", (err) => console.error("Redis error:", err.message));
  redis.connect().catch((err) => console.error("Redis connect failed:", err.message));
}

const service = new TodoService(repository);
const app = createApp({ service, redis });

const server = app.listen(PORT, () => {
  console.log(`Todos API listening on port ${PORT} (storage: ${STORAGE})`);
});

// Graceful shutdown so `docker compose down` doesn't have to force-kill us.
async function shutdown() {
  console.log("Shutting down...");
  server.close();
  if (repository.close) await repository.close().catch(() => {});
  if (redis) await redis.quit().catch(() => {});
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

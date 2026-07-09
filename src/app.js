const express = require("express");

// HTTP layer. Talks only to the service — storage is invisible from here.
function createApp({ service, redis = null }) {
  const app = express();
  app.use(express.json());

  // Small helper: routes use integer ids; reject anything else early.
  function parseId(req, res) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "id must be a positive integer" });
      return null;
    }
    return id;
  }

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/todos", async (req, res, next) => {
    try {
      res.json(await service.listTodos());
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/todos", async (req, res, next) => {
    try {
      const todo = await service.createTodo(req.body?.title);
      res.status(201).json(todo);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/todos/:id", async (req, res, next) => {
    try {
      const id = parseId(req, res);
      if (id === null) return;
      const todo = await service.getTodo(id);
      if (!todo) return res.status(404).json({ error: "Todo not found" });
      res.json(todo);
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/todos/:id", async (req, res, next) => {
    try {
      const id = parseId(req, res);
      if (id === null) return;
      const todo = await service.updateTodo(id, req.body ?? {});
      if (!todo) return res.status(404).json({ error: "Todo not found" });
      res.json(todo);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/todos/:id", async (req, res, next) => {
    try {
      const id = parseId(req, res);
      if (id === null) return;
      const removed = await service.deleteTodo(id);
      if (!removed) return res.status(404).json({ error: "Todo not found" });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // Stretch goal: prove the app can reach Redis (used from Week 4 onwards).
  app.get("/api/redis/ping", async (req, res) => {
    if (!redis) {
      return res.status(503).json({ error: "Redis is not configured (REDIS_URL missing)" });
    }
    try {
      const pong = await redis.ping();
      res.json({ redis: pong });
    } catch (err) {
      res.status(503).json({ error: "Redis unreachable" });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Central error handler: validation errors carry err.status (400),
  // anything else is a 500.
  app.use((err, req, res, next) => {
    const status = err.status ?? 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? "Internal server error" : err.message });
  });

  return app;
}

module.exports = { createApp };

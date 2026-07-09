const { Pool, types } = require("pg");

// pg returns BIGINT (int8) as a string by default. Parse it to a number so
// this repository returns exactly the same shapes as the in-memory one.
types.setTypeParser(types.builtins.INT8, (value) => Number(value));

// Postgres repository — same method signatures as InMemoryTodoRepository,
// so it can be swapped in without touching the service or the routes.
class PostgresTodoRepository {
  constructor(connectionString) {
    this.pool = new Pool({ connectionString });
  }

  async list() {
    const { rows } = await this.pool.query(
      "SELECT id, title, done, created_at FROM todos ORDER BY id"
    );
    return rows;
  }

  async get(id) {
    const { rows } = await this.pool.query(
      "SELECT id, title, done, created_at FROM todos WHERE id = $1",
      [id]
    );
    return rows[0] ?? null;
  }

  async create({ title }) {
    const { rows } = await this.pool.query(
      "INSERT INTO todos (title) VALUES ($1) RETURNING id, title, done, created_at",
      [title]
    );
    return rows[0];
  }

  async update(id, patch) {
    // COALESCE keeps the current value for any field not present in the patch.
    const { rows } = await this.pool.query(
      `UPDATE todos
         SET title = COALESCE($2, title),
             done  = COALESCE($3, done)
       WHERE id = $1
       RETURNING id, title, done, created_at`,
      [id, patch.title ?? null, patch.done ?? null]
    );
    return rows[0] ?? null;
  }

  async remove(id) {
    const result = await this.pool.query("DELETE FROM todos WHERE id = $1", [id]);
    return result.rowCount > 0;
  }

  async close() {
    await this.pool.end();
  }
}

module.exports = { PostgresTodoRepository };

// Business logic. Depends only on the repository *interface*
// (list/get/create/update/remove) — it never knows whether the data
// lives in a Map or in Postgres.
class TodoService {
  constructor(repository) {
    this.repository = repository;
  }

  listTodos() {
    return this.repository.list();
  }

  getTodo(id) {
    return this.repository.get(id);
  }

  createTodo(title) {
    if (typeof title !== "string" || title.trim() === "") {
      const err = new Error("'title' is required and must be a non-empty string");
      err.status = 400;
      throw err;
    }
    return this.repository.create({ title: title.trim() });
  }

  updateTodo(id, patch) {
    const clean = {};
    if (patch.title !== undefined) {
      if (typeof patch.title !== "string" || patch.title.trim() === "") {
        const err = new Error("'title' must be a non-empty string");
        err.status = 400;
        throw err;
      }
      clean.title = patch.title.trim();
    }
    if (patch.done !== undefined) {
      if (typeof patch.done !== "boolean") {
        const err = new Error("'done' must be a boolean");
        err.status = 400;
        throw err;
      }
      clean.done = patch.done;
    }
    return this.repository.update(id, clean);
  }

  deleteTodo(id) {
    return this.repository.remove(id);
  }
}

module.exports = { TodoService };

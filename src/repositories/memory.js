// In-memory repository — this is what the A2 service used.
// Every method is async so its signature is identical to the Postgres
// repository: the service cannot tell which one it is talking to.
class InMemoryTodoRepository {
  constructor() {
    this.todos = new Map();
    this.nextId = 1;
  }

  async list() {
    return [...this.todos.values()];
  }

  async get(id) {
    return this.todos.get(Number(id)) ?? null;
  }

  async create({ title }) {
    const todo = {
      id: this.nextId++,
      title,
      done: false,
      created_at: new Date(),
    };
    this.todos.set(todo.id, todo);
    return todo;
  }

  async update(id, patch) {
    const todo = this.todos.get(Number(id));
    if (!todo) return null;
    if (patch.title !== undefined) todo.title = patch.title;
    if (patch.done !== undefined) todo.done = patch.done;
    return todo;
  }

  async remove(id) {
    return this.todos.delete(Number(id));
  }
}

module.exports = { InMemoryTodoRepository };

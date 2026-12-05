import { buildApp } from "../server";
import type { FastifyInstance } from "fastify";
import type { Task } from "../models/task";

describe("Tasks CRUD API", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  // Reset data between tests
  beforeEach(async () => {
    await app.inject({ method: "DELETE", url: "/tasks/all" });
  });

  // ─── POST /tasks ────────────────────────────────────────────────

  describe("POST /tasks", () => {
    it("creates a task with valid data", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Buy milk", description: "2% fat" },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body) as Task;
      expect(body.title).toBe("Buy milk");
      expect(body.description).toBe("2% fat");
      expect(body.status).toBe("todo");
      expect(body.id).toBeTruthy();
      expect(body.created_at).toBeTruthy();
      expect(body.updated_at).toBeTruthy();
    });

    it("creates a task without description", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Simple task" },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body) as Task;
      expect(body.description).toBe("");
    });

    it("returns 400 when title is missing", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { description: "No title" },
      });

      expect(res.statusCode).toBe(400);
    });

    it("returns 400 when title is too short", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "ab" },
      });

      expect(res.statusCode).toBe(400);
    });

    it("returns 400 when description exceeds 500 characters", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Valid title", description: "x".repeat(501) },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── GET /tasks ─────────────────────────────────────────────────

  describe("GET /tasks", () => {
    it("returns an empty list when no tasks exist", async () => {
      const res = await app.inject({ method: "GET", url: "/tasks" });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body)).toEqual([]);
    });

    it("returns all created tasks", async () => {
      await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Task one" },
      });
      await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Task two" },
      });

      const res = await app.inject({ method: "GET", url: "/tasks" });
      expect(res.statusCode).toBe(200);
      const tasks = JSON.parse(res.body) as Task[];
      expect(tasks).toHaveLength(2);
    });
  });

  // ─── PATCH /tasks/:id ──────────────────────────────────────────

  describe("PATCH /tasks/:id", () => {
    it("updates a task's title and status", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Original" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "PATCH",
        url: `/tasks/${task.id}`,
        payload: { title: "Updated title", status: "done" },
      });

      expect(res.statusCode).toBe(200);
      const updated = JSON.parse(res.body) as Task;
      expect(updated.title).toBe("Updated title");
      expect(updated.status).toBe("done");
      expect(updated.id).toBe(task.id);
    });

    it("returns 404 for non-existent task", async () => {
      const res = await app.inject({
        method: "PATCH",
        url: "/tasks/non-existent-uuid",
        payload: { title: "Nope" },
      });

      expect(res.statusCode).toBe(404);
    });

    it("returns 400 when title is too short", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Valid task" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "PATCH",
        url: `/tasks/${task.id}`,
        payload: { title: "ab" },
      });

      expect(res.statusCode).toBe(400);
    });

    it("returns 400 when description is null (not 500)", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Valid task" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "PATCH",
        url: `/tasks/${task.id}`,
        payload: { description: null },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.errors).toBeDefined();
      expect(body.errors[0].field).toBe("description");
    });
  });

  // ─── DELETE /tasks/:id ─────────────────────────────────────────

  describe("DELETE /tasks/:id", () => {
    it("deletes an existing task", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "To delete" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "DELETE",
        url: `/tasks/${task.id}`,
      });
      expect(res.statusCode).toBe(204);

      // Verify it's gone
      const list = await app.inject({ method: "GET", url: "/tasks" });
      const tasks = JSON.parse(list.body) as Task[];
      expect(tasks).toHaveLength(0);
    });

    it("returns 404 for non-existent task", async () => {
      const res = await app.inject({
        method: "DELETE",
        url: "/tasks/non-existent-uuid",
      });

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── Special :id = "all" ───────────────────────────────────────

  describe("DELETE /tasks/all (reset)", () => {
    it("clears all tasks from the database", async () => {
      await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Task A" },
      });
      await app.inject({
        method: "POST",
        url: "/tasks",
        payload: { title: "Task B" },
      });

      const res = await app.inject({ method: "DELETE", url: "/tasks/all" });
      expect(res.statusCode).toBe(204);

      const list = await app.inject({ method: "GET", url: "/tasks" });
      expect(JSON.parse(list.body)).toEqual([]);
    });
  });
});

import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../server";
import type { FastifyInstance } from "fastify";
import type { Task } from "../models/task";
import { getDatabase } from "../db/init";

describe("CORS configuration", () => {
  let app: FastifyInstance;

  before(async () => {
    app = buildApp();
    await app.ready();
  });

  after(async () => {
    await app.close();
  });

  it("returns access-control-allow-origin for allowed origin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/tasks",
      headers: { origin: "http://localhost:5173" },
    });

    assert.equal(res.statusCode, 200);
    assert.equal(
      res.headers["access-control-allow-origin"],
      "http://localhost:5173",
    );
  });

  it("does not return access-control-allow-origin for foreign origin", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/tasks",
      headers: { origin: "http://evil.example.com" },
    });

    assert.equal(res.statusCode, 200);
    assert.notEqual(
      res.headers["access-control-allow-origin"],
      "http://evil.example.com",
    );
  });
});

describe("Tasks CRUD API", () => {
  let app: FastifyInstance;

  before(async () => {
    app = buildApp();
    await app.ready();
  });

  after(async () => {
    await app.close();
  });

  // Reset data between tests by clearing the tasks table directly
  beforeEach(() => {
    const db = getDatabase();
    db.exec("DELETE FROM tasks");
  });

  // ─── POST /api/tasks ────────────────────────────────────────────────

  describe("POST /api/tasks", () => {
    it("creates a task with valid data", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Buy milk", description: "2% fat" },
      });

      assert.equal(res.statusCode, 201);
      const body = JSON.parse(res.body) as Task;
      assert.equal(body.title, "Buy milk");
      assert.equal(body.description, "2% fat");
      assert.equal(body.status, "todo");
      assert.ok(body.id);
      assert.ok(body.created_at);
      assert.ok(body.updated_at);
    });

    it("creates a task without description", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Simple task" },
      });

      assert.equal(res.statusCode, 201);
      const body = JSON.parse(res.body) as Task;
      assert.equal(body.description, "");
    });

    it("returns 400 when title is missing", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { description: "No title" },
      });

      assert.equal(res.statusCode, 400);
    });

    it("returns 400 when title is too short", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "ab" },
      });

      assert.equal(res.statusCode, 400);
    });

    it("returns 400 when description exceeds 500 characters", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Valid title", description: "x".repeat(501) },
      });

      assert.equal(res.statusCode, 400);
    });
  });

  // ─── GET /api/tasks ─────────────────────────────────────────────────

  describe("GET /api/tasks", () => {
    it("returns an empty list when no tasks exist", async () => {
      const res = await app.inject({ method: "GET", url: "/api/tasks" });

      assert.equal(res.statusCode, 200);
      assert.deepEqual(JSON.parse(res.body), []);
    });

    it("returns all created tasks", async () => {
      await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Task one" },
      });
      await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Task two" },
      });

      const res = await app.inject({ method: "GET", url: "/api/tasks" });
      assert.equal(res.statusCode, 200);
      const tasks = JSON.parse(res.body) as Task[];
      assert.equal(tasks.length, 2);
    });
  });

  // ─── PATCH /api/tasks/:id ──────────────────────────────────────────

  describe("PATCH /api/tasks/:id", () => {
    it("updates a task's title and status", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Original" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "PATCH",
        url: `/api/tasks/${task.id}`,
        payload: { title: "Updated title", status: "done" },
      });

      assert.equal(res.statusCode, 200);
      const updated = JSON.parse(res.body) as Task;
      assert.equal(updated.title, "Updated title");
      assert.equal(updated.status, "done");
      assert.equal(updated.id, task.id);
    });

    it("returns 404 for non-existent task", async () => {
      const res = await app.inject({
        method: "PATCH",
        url: "/api/tasks/non-existent-uuid",
        payload: { title: "Nope" },
      });

      assert.equal(res.statusCode, 404);
    });

    it("returns 400 when title is too short", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Valid task" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "PATCH",
        url: `/api/tasks/${task.id}`,
        payload: { title: "ab" },
      });

      assert.equal(res.statusCode, 400);
    });

    it("returns 400 when description is null", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "Valid task" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "PATCH",
        url: `/api/tasks/${task.id}`,
        payload: { description: null },
      });

      assert.equal(res.statusCode, 400);
      const body = JSON.parse(res.body);
      assert.ok(body.errors);
      assert.equal(body.errors[0].field, "description");
    });
  });

  // ─── DELETE /api/tasks/:id ─────────────────────────────────────────

  describe("DELETE /api/tasks/:id", () => {
    it("deletes an existing task", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/api/tasks",
        payload: { title: "To delete" },
      });
      const task = JSON.parse(created.body) as Task;

      const res = await app.inject({
        method: "DELETE",
        url: `/api/tasks/${task.id}`,
      });
      assert.equal(res.statusCode, 204);

      // Verify it's gone
      const list = await app.inject({ method: "GET", url: "/api/tasks" });
      const tasks = JSON.parse(list.body) as Task[];
      assert.equal(tasks.length, 0);
    });

    it("returns 404 for non-existent task", async () => {
      const res = await app.inject({
        method: "DELETE",
        url: "/api/tasks/non-existent-uuid",
      });

      assert.equal(res.statusCode, 404);
    });
  });
});

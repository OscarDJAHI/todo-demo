import { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { getDatabase, resetDatabase } from "../db/init";
import type { Task } from "../models/task";
import { validateCreateTask, validateUpdateTask } from "../utils/validation";

/**
 * Register CRUD routes for /api/tasks on the given Fastify instance.
 */
export async function taskRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /api/tasks – Create a new task.
   */
  app.post("/api/tasks", async (request, reply) => {
    try {
      const errors = validateCreateTask(request.body);
      if (errors.length > 0) {
        app.log.warn(
          { errors, body: request.body },
          "Validation failed on POST /api/tasks",
        );
        return reply.status(400).send({ errors });
      }

      const body = request.body as { title: string; description?: string };
      const now = new Date().toISOString();
      const task: Task = {
        id: randomUUID(),
        title: body.title.trim(),
        description: body.description ?? "",
        status: "todo",
        created_at: now,
        updated_at: now,
      };

      const db = getDatabase();
      db.prepare(
        `INSERT INTO tasks (id, title, description, status, created_at, updated_at)
         VALUES (@id, @title, @description, @status, @created_at, @updated_at)`,
      ).run(task);

      app.log.info({ task }, "Task created");
      return reply.status(201).send(task);
    } catch (err) {
      app.log.error(err, "Error in POST /api/tasks");
      return reply.status(500).send({ error: "Internal server error" });
    }
  });

  /**
   * GET /api/tasks – List all tasks.
   */
  app.get("/api/tasks", async (_request, reply) => {
    try {
      const db = getDatabase();
      const tasks = db
        .prepare("SELECT * FROM tasks ORDER BY created_at DESC")
        .all() as Task[];
      app.log.info({ count: tasks.length }, "Tasks listed");
      return reply.status(200).send(tasks);
    } catch (err) {
      app.log.error(err, "Error in GET /api/tasks");
      return reply.status(500).send({ error: "Internal server error" });
    }
  });

  /**
   * PATCH /api/tasks/:id – Update a task (partial update).
   * :id accepts a UUID. The special value "all" resets the DB (dev-only).
   */
  app.patch("/api/tasks/:id", async (request, reply) => {
    try {
      const { id } = request.params as { id: string };

      // Dev helper: PATCH /api/tasks/all resets the DB
      if (id === "all") {
        resetDatabase();
        app.log.info("Database reset via PATCH /api/tasks/all");
        return reply.status(200).send({ message: "Database reset" });
      }

      const errors = validateUpdateTask(request.body);
      if (errors.length > 0) {
        app.log.warn(
          { errors, body: request.body },
          "Validation failed on PATCH /api/tasks/:id",
        );
        return reply.status(400).send({ errors });
      }

      const db = getDatabase();
      const existing = db
        .prepare("SELECT * FROM tasks WHERE id = ?")
        .get(id) as Task | undefined;
      if (!existing) {
        return reply.status(404).send({ error: "Task not found" });
      }

      const body = request.body as Partial<
        Pick<Task, "title" | "description" | "status">
      >;
      const updated: Task = {
        ...existing,
        title: body.title !== undefined ? body.title.trim() : existing.title,
        description:
          body.description !== undefined
            ? body.description
            : existing.description,
        status: body.status !== undefined ? body.status : existing.status,
        updated_at: new Date().toISOString(),
      };

      db.prepare(
        `UPDATE tasks SET title = @title, description = @description, status = @status, updated_at = @updated_at
         WHERE id = @id`,
      ).run(updated);

      app.log.info({ task: updated }, "Task updated");
      return reply.status(200).send(updated);
    } catch (err) {
      app.log.error(err, "Error in PATCH /api/tasks/:id");
      return reply.status(500).send({ error: "Internal server error" });
    }
  });

  /**
   * DELETE /api/tasks/:id – Delete a task.
   * :id accepts a UUID. The special value "all" resets the DB (dev-only).
   */
  app.delete("/api/tasks/:id", async (request, reply) => {
    try {
      const { id } = request.params as { id: string };

      // Dev helper: DELETE /api/tasks/all resets the DB
      if (id === "all") {
        resetDatabase();
        app.log.info("Database reset via DELETE /api/tasks/all");
        return reply.status(204).send();
      }

      const db = getDatabase();
      const result = db.prepare("DELETE FROM tasks WHERE id = ?").run(id);

      if (result.changes === 0) {
        return reply.status(404).send({ error: "Task not found" });
      }

      app.log.info({ id }, "Task deleted");
      return reply.status(204).send();
    } catch (err) {
      app.log.error(err, "Error in DELETE /api/tasks/:id");
      return reply.status(500).send({ error: "Internal server error" });
    }
  });
}

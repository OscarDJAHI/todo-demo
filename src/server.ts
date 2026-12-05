import Fastify, { FastifyInstance } from "fastify";
import { getDatabase, closeDatabase } from "./db/init";
import { taskRoutes } from "./routes/tasks";

/**
 * Build and configure the Fastify application.
 */
export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: true,
  });

  // Initialise the database on startup
  app.addHook("onReady", async () => {
    getDatabase();
    app.log.info("Database initialised");
  });

  // Graceful shutdown: close DB
  app.addHook("onClose", async () => {
    closeDatabase();
    app.log.info("Database connection closed");
  });

  // Health-check route
  app.get("/health", async () => {
    return { ok: true };
  });

  // Task CRUD routes
  app.register(taskRoutes);

  return app;
}

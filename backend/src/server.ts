import Fastify, { FastifyInstance } from "fastify";
import { getDatabase, closeDatabase } from "./db/init";
import { healthPayload } from "./health";

/**
 * Build and configure the Fastify application.
 */
export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? "info" },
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

  // Health-check route (used by the Docker HEALTHCHECK and k8s probes)
  app.get("/health", async () => healthPayload());

  return app;
}

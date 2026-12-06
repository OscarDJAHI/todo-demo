import path from "node:path";
import Fastify, { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { getDatabase, closeDatabase } from "./db/init";
import { healthPayload } from "./health";
import { taskRoutes } from "./routes/tasks";

/**
 * Build and configure the Fastify application.
 */
export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? "info" },
  });

  // CORS – allow the frontend origin in dev (default http://localhost:5173)
  const allowedOrigin =
    process.env.CORS_ORIGIN ?? "http://localhost:5173";
  app.register(cors, {
    origin: allowedOrigin,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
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

  // Structured request/response logging hook (no body – avoid leaking user data)
  app.addHook("onResponse", async (request, reply) => {
    app.log.info(
      {
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        responseTime: reply.elapsedTime,
      },
      "request completed",
    );
  });

  // Health-check route (used by the Docker HEALTHCHECK and k8s probes)
  app.get("/health", async () => healthPayload());

  // Task CRUD routes
  app.register(taskRoutes);

  // Serve compiled frontend assets from the public directory.
  // In the Docker image the frontend build lands at /app/public;
  // override via STATIC_DIR env var if needed.
  const publicDir = process.env.STATIC_DIR
    ?? path.join(__dirname, "..", "public");
  app.register(fastifyStatic, {
    root: publicDir,
    wildcard: false,       // disable wildcard route so we control the fallback
  });

  // SPA fallback: any GET outside /api/* and /health serves index.html
  // so that client-side routing works. API routes keep their normal 404 JSON.
  app.setNotFoundHandler(async (request, reply) => {
    if (
      request.method === "GET" &&
      !request.url.startsWith("/api/") &&
      request.url !== "/health"
    ) {
      return reply.sendFile("index.html");
    }
    return reply.status(404).send({ error: "Not found" });
  });

  return app;
}

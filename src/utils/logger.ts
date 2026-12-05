import pino from "pino";

/**
 * Shared structured logger (pino).
 * Fastify ships its own pino instance, but this standalone logger
 * can be used in modules that don't have access to the Fastify request.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  transport:
    process.env.NODE_ENV !== "production"
      ? { target: "pino-pretty", options: { colorize: true } }
      : undefined,
});

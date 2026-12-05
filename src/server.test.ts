import { buildApp } from "./server";
import type { FastifyInstance } from "fastify";

describe("Server", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /health returns { ok: true }", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ ok: true });
  });

  it("GET /unknown returns 404", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/unknown",
    });

    expect(response.statusCode).toBe(404);
  });
});

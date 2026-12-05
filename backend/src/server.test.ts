import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "./server";
import type { FastifyInstance } from "fastify";

describe("Server", () => {
  let app: FastifyInstance;

  before(async () => {
    app = buildApp();
    await app.ready();
  });

  after(async () => {
    await app.close();
  });

  it("GET /health returns { ok: true }", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(JSON.parse(response.body), { ok: true });
  });

  it("GET /unknown returns 404", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/unknown",
    });

    assert.equal(response.statusCode, 404);
  });
});

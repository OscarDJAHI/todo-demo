import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { buildApp } from "./server";
import type { FastifyInstance } from "fastify";

describe("Server", () => {
  let app: FastifyInstance;
  let tmpDir: string;

  before(async () => {
    // Create a temp public dir with a minimal index.html for static serving
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "todo-test-"));
    fs.writeFileSync(
      path.join(tmpDir, "index.html"),
      "<!DOCTYPE html><html><body>Todo App</body></html>",
    );
    process.env.STATIC_DIR = tmpDir;

    app = buildApp();
    await app.ready();
  });

  after(async () => {
    await app.close();
    delete process.env.STATIC_DIR;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /health returns { status: 'ok', timestamp }", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body) as { status: string; timestamp: string };
    assert.equal(body.status, "ok");
    assert.ok(!Number.isNaN(Date.parse(body.timestamp)), "timestamp must be ISO 8601");
  });

  it("GET / returns 200 with HTML content", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/",
    });

    assert.equal(response.statusCode, 200);
    assert.ok(
      response.headers["content-type"]?.toString().includes("text/html"),
      `Expected text/html, got ${response.headers["content-type"]}`,
    );
    assert.ok(response.body.includes("Todo App"));
  });

  it("GET /index.html returns 200 with HTML content", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/index.html",
    });

    assert.equal(response.statusCode, 200);
    assert.ok(
      response.headers["content-type"]?.toString().includes("text/html"),
    );
  });

  it("SPA fallback: GET /some/spa/route returns index.html", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/some/spa/route",
    });

    assert.equal(response.statusCode, 200);
    assert.ok(
      response.headers["content-type"]?.toString().includes("text/html"),
    );
    assert.ok(response.body.includes("Todo App"));
  });

  it("GET /api/unknown returns 404 JSON (not SPA fallback)", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/unknown",
    });

    assert.equal(response.statusCode, 404);
    const body = JSON.parse(response.body) as { error: string };
    assert.ok(body.error, "Should return a JSON error body");
  });

  it("POST /unknown returns 404 JSON (SPA fallback is GET-only)", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/unknown",
    });

    assert.equal(response.statusCode, 404);
    const body = JSON.parse(response.body) as { error: string };
    assert.ok(body.error, "Should return a JSON error body");
  });
});

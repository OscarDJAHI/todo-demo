import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { healthPayload } from "./health";

describe("healthPayload", () => {
  it("returns status ok and an ISO 8601 timestamp", () => {
    const fixed = new Date("2026-12-05T10:00:00.000Z");
    assert.deepEqual(healthPayload(fixed), {
      status: "ok",
      timestamp: "2026-12-05T10:00:00.000Z",
    });
  });

  it("defaults to the current time", () => {
    const { timestamp } = healthPayload();
    assert.ok(!Number.isNaN(Date.parse(timestamp)), "timestamp must be parseable");
  });
});

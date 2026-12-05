import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDatabase, closeDatabase } from "./init";

describe("Database", () => {
  it("initialises an in-memory database in non-production mode", () => {
    const db = getDatabase();
    assert.ok(db, "database should be truthy");

    // Verify we can execute a basic query
    const result = db.prepare("SELECT 1 AS value").get() as { value: number };
    assert.equal(result.value, 1);

    closeDatabase();
  });

  it("can create tables and insert data", () => {
    const db = getDatabase();

    db.exec(`
      CREATE TABLE IF NOT EXISTS test_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL
      )
    `);

    const insert = db.prepare("INSERT INTO test_items (name) VALUES (?)");
    const info = insert.run("test-item");
    assert.equal(info.changes, 1);

    const row = db
      .prepare("SELECT name FROM test_items WHERE id = ?")
      .get(info.lastInsertRowid) as { name: string };
    assert.equal(row.name, "test-item");

    closeDatabase();
  });
});

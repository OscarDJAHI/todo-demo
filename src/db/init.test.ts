import { getDatabase, closeDatabase } from "./init";

describe("Database", () => {
  afterEach(() => {
    closeDatabase();
  });

  it("initialises an in-memory database in non-production mode", () => {
    const db = getDatabase();
    expect(db).toBeTruthy();

    // Verify we can execute a basic query
    const result = db.prepare("SELECT 1 AS value").get() as { value: number };
    expect(result.value).toBe(1);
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
    expect(info.changes).toBe(1);

    const row = db
      .prepare("SELECT name FROM test_items WHERE id = ?")
      .get(info.lastInsertRowid) as { name: string };
    expect(row.name).toBe("test-item");
  });
});

import Database from "better-sqlite3";

let db: Database.Database | null = null;

/**
 * Initialise and return the SQLite database instance.
 * Uses :memory: when NODE_ENV !== "production", otherwise a file-based DB.
 * The DB path in production is read from the DATABASE_PATH env var
 * (defaults to "./data/todo.db").
 */
export function getDatabase(): Database.Database {
  if (db) return db;

  const isProduction = process.env.NODE_ENV === "production";
  const dbPath = isProduction
    ? (process.env.DATABASE_PATH ?? "./data/todo.db")
    : ":memory:";

  db = new Database(dbPath);

  // Enable WAL mode for better concurrent read performance (file-based only)
  if (isProduction) {
    db.pragma("journal_mode = WAL");
  }

  return db;
}

/**
 * Close the database connection (useful for graceful shutdown).
 */
export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}

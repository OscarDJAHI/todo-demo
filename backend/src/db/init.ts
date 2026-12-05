import Database from "better-sqlite3";

let db: Database.Database | null = null;

/**
 * Initialise and return the SQLite database instance.
 * The path is read from the DB_PATH env var when set. Otherwise it defaults to
 * "/tmp/tasks.db" in production and ":memory:" in other modes (tests, dev).
 */
export function getDatabase(): Database.Database {
  if (db) return db;

  const isProduction = process.env.NODE_ENV === "production";
  const dbPath =
    process.env.DB_PATH ?? (isProduction ? "/tmp/tasks.db" : ":memory:");

  db = new Database(dbPath);

  // Enable WAL mode for better concurrent read performance (file-based only)
  if (dbPath !== ":memory:") {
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

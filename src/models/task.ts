/**
 * Task model – represents a to-do item stored in SQLite.
 */
export interface Task {
  id: string;
  title: string;
  description: string;
  status: "todo" | "done";
  created_at: string; // ISO-8601
  updated_at: string; // ISO-8601
}

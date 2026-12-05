/** Tâche telle que renvoyée par l'API backend (voir backend/src/models/task.ts). */
export interface Task {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'done';
  created_at: string;
  updated_at: string;
}

/** Données envoyées à POST /tasks. */
export interface CreateTaskInput {
  title: string;
  description?: string;
}

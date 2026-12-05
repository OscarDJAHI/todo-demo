import type { APIRequestContext } from '@playwright/test';

/** URL de l'API appelée directement (sans proxy Vite) pour remettre la base à zéro. */
export const API_URL: string = process.env.E2E_API_URL ?? 'http://localhost:3000/api';

export interface TaskDto {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'done';
}

/**
 * Supprime toutes les tâches via l'API : chaque scénario démarre sur une base vide,
 * il ne dépend donc d'aucun test précédent.
 */
export async function resetTasks(request: APIRequestContext): Promise<void> {
  const tasks = await fetchTasks(request);
  for (const task of tasks) {
    const deleted = await request.delete(`${API_URL}/tasks/${encodeURIComponent(task.id)}`);
    if (!deleted.ok()) {
      throw new Error(`Réinitialisation impossible : DELETE ${task.id} -> ${deleted.status()}`);
    }
  }
}

/** Crée une tâche directement via l'API (préparation de scénario, sans passer par l'UI). */
export async function seedTask(
  request: APIRequestContext,
  input: { title: string; description?: string }
): Promise<TaskDto> {
  const response = await request.post(`${API_URL}/tasks`, {
    data: { title: input.title, description: input.description ?? '' },
  });
  if (!response.ok()) {
    throw new Error(`Préparation impossible : POST /tasks -> ${response.status()}`);
  }
  return (await response.json()) as TaskDto;
}

/** Lit le statut d'une tâche côté API (vérification de persistance). */
export async function fetchTaskStatus(
  request: APIRequestContext,
  id: string
): Promise<'todo' | 'done' | 'missing'> {
  const tasks = await fetchTasks(request);
  const found = tasks.find((t) => t.id === id);
  return found ? found.status : 'missing';
}

/** Titres présents côté API, triés, pour vérifier l'état final. */
export async function fetchTaskTitles(request: APIRequestContext): Promise<string[]> {
  const tasks = await fetchTasks(request);
  return tasks.map((t) => t.title).sort();
}

async function fetchTasks(request: APIRequestContext): Promise<TaskDto[]> {
  const response = await request.get(`${API_URL}/tasks`);
  if (!response.ok()) {
    throw new Error(`Lecture impossible : GET /tasks -> ${response.status()}`);
  }
  return (await response.json()) as TaskDto[];
}

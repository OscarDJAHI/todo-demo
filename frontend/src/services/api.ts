import type { CreateTaskInput, Task, UpdateTaskInput } from '../types/task';

/**
 * URL de base de l'API backend. Par défaut « /api » (relatif) : en dev, le serveur
 * Vite relaie /api vers le backend (server.proxy) ; en production, le backend sert
 * le front et l'API sur la même origine. Surchargeable via VITE_API_URL (non secrète).
 */
export const API_BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

/** Erreur levée quand l'API répond en erreur ou est injoignable. */
export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const NETWORK_ERROR_MESSAGE = 'Impossible de joindre le serveur. Réessayez plus tard.';

/**
 * Crée une tâche via POST /tasks.
 * @throws {ApiError} si la requête échoue, est refusée (400) ou si le réseau est coupé.
 */
export async function createTask(
  input: CreateTaskInput,
  fetchFn: typeof fetch = fetch
): Promise<Task> {
  const response = await send(
    fetchFn,
    `${API_BASE_URL}/tasks`,
    { method: 'POST', body: JSON.stringify(input) },
    "La tâche n'a pas été créée."
  );
  return (await response.json()) as Task;
}

/**
 * Récupère toutes les tâches via GET /tasks.
 * @throws {ApiError} si la requête échoue ou si le réseau est coupé.
 */
export async function getTasks(fetchFn: typeof fetch = fetch): Promise<Task[]> {
  const response = await send(
    fetchFn,
    `${API_BASE_URL}/tasks`,
    { method: 'GET' },
    'Les tâches n’ont pas pu être chargées.'
  );
  return (await response.json()) as Task[];
}

/**
 * Met à jour partiellement une tâche via PATCH /tasks/{id}
 * (titre, description et/ou statut `todo` | `done`).
 * @throws {ApiError} si la requête échoue, est refusée (400, 404) ou si le réseau est coupé.
 */
export async function updateTask(
  id: string,
  input: UpdateTaskInput,
  fetchFn: typeof fetch = fetch
): Promise<Task> {
  const response = await send(
    fetchFn,
    `${API_BASE_URL}/tasks/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    'La tâche n’a pas pu être mise à jour.'
  );
  return (await response.json()) as Task;
}

/**
 * Supprime une tâche via DELETE /tasks/{id} (204 No Content en cas de succès).
 * @throws {ApiError} si la requête échoue, la tâche est introuvable (404) ou si le réseau est coupé.
 */
export async function deleteTask(id: string, fetchFn: typeof fetch = fetch): Promise<void> {
  await send(
    fetchFn,
    `${API_BASE_URL}/tasks/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    'La tâche n’a pas pu être supprimée.'
  );
}

/** Envoie la requête ; lève une ApiError lisible si elle échoue. */
async function send(
  fetchFn: typeof fetch,
  url: string,
  init: { method: string; body?: string },
  fallbackMessage: string
): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetchFn(url, { ...init, headers });
  } catch {
    throw new ApiError(NETWORK_ERROR_MESSAGE);
  }

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response, fallbackMessage), response.status);
  }
  return response;
}

async function readErrorMessage(response: Response, fallbackMessage: string): Promise<string> {
  try {
    const data = (await response.json()) as { errors?: unknown; error?: unknown };
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      return data.errors.map(String).join(' ; ');
    }
    if (typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    // corps non JSON : on retombe sur le message générique
  }
  return fallbackMessage;
}

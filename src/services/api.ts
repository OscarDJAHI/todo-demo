import type { CreateTaskInput, Task } from '../types/task';

/**
 * URL de base de l'API backend. Configurable via la variable d'environnement
 * VITE_API_URL (non secrète, voir .env.example) ; défaut : http://localhost:3000.
 */
export const API_BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000';

/** Erreur levée quand l'API répond en erreur ou est injoignable. */
export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Crée une tâche via POST /tasks.
 * @throws {ApiError} si la requête échoue, est refusée (400) ou si le réseau est coupé.
 */
export async function createTask(
  input: CreateTaskInput,
  fetchFn: typeof fetch = fetch
): Promise<Task> {
  let response: Response;
  try {
    response = await fetchFn(`${API_BASE_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    throw new ApiError('Impossible de joindre le serveur. Réessayez plus tard.');
  }

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as Task;
}

async function readErrorMessage(response: Response): Promise<string> {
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
  return `Erreur du serveur (${response.status}). La tâche n'a pas été créée.`;
}

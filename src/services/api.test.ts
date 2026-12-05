import { describe, expect, it, vi } from 'vitest';
import { ApiError, createTask, deleteTask, getTasks, updateTask } from './api';

const createdTask = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Acheter du pain',
  description: 'Baguette tradition',
  status: 'todo',
  created_at: '2026-12-05T10:00:00.000Z',
  updated_at: '2026-12-05T10:00:00.000Z',
};

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('createTask', () => {
  it('envoie un POST JSON sur /tasks et renvoie la tâche créée', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse(createdTask, 201));

    const task = await createTask(
      { title: 'Acheter du pain', description: 'Baguette tradition' },
      fetchFn
    );

    expect(task).toEqual(createdTask);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/tasks$/);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({
      title: 'Acheter du pain',
      description: 'Baguette tradition',
    });
  });

  it('lève une ApiError avec les messages de validation du serveur (400)', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({ errors: ['title is required'] }, 400));

    const promise = createTask({ title: '' }, fetchFn);

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({ status: 400, message: 'title is required' });
  });

  it('lève une ApiError générique si le corps d’erreur n’est pas du JSON (500)', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('<html>boom</html>', { status: 500 }));

    await expect(createTask({ title: 'x' }, fetchFn)).rejects.toMatchObject({ status: 500 });
  });

  it('lève une ApiError lisible si le réseau est coupé', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    const promise = createTask({ title: 'x' }, fetchFn);

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({ status: null });
  });
});

describe('getTasks / updateTask / deleteTask', () => {
  it('getTasks envoie un GET /tasks et renvoie le tableau', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse([createdTask], 200));

    const tasks = await getTasks(fetchFn);

    expect(tasks).toEqual([createdTask]);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/tasks$/);
    expect(init.method).toBe('GET');
  });

  it('updateTask envoie un PATCH JSON sur /tasks/{id}', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(jsonResponse({ ...createdTask, status: 'done' }, 200));

    const task = await updateTask(createdTask.id, { status: 'done' }, fetchFn);

    expect(task.status).toBe('done');
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(new RegExp(`/tasks/${createdTask.id}$`));
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ status: 'done' });
  });

  it('updateTask lève une ApiError avec le message serveur (400)', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(jsonResponse({ errors: ['Title must be at least 3 characters'] }, 400));

    await expect(updateTask(createdTask.id, { title: 'ab' }, fetchFn)).rejects.toMatchObject({
      status: 400,
      message: 'Title must be at least 3 characters',
    });
  });

  it('deleteTask envoie un DELETE et accepte la réponse 204', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deleteTask(createdTask.id, fetchFn)).resolves.toBeUndefined();
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(new RegExp(`/tasks/${createdTask.id}$`));
    expect(init.method).toBe('DELETE');
  });

  it('deleteTask lève une ApiError (404) si la tâche est introuvable', async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({ error: 'Task not found' }, 404));

    await expect(deleteTask(createdTask.id, fetchFn)).rejects.toMatchObject({
      status: 404,
      message: 'Task not found',
    });
  });
});

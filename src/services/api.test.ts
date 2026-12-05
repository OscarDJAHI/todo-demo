import { describe, expect, it, vi } from 'vitest';
import { ApiError, createTask } from './api';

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

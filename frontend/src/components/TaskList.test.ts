import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TaskList from './TaskList.vue';
import type { Task } from '../types/task';

const taskA: Task = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Acheter du pain',
  description: 'Baguette tradition',
  status: 'todo',
  created_at: '2026-12-05T10:00:00.000Z',
  updated_at: '2026-12-05T10:00:00.000Z',
};

const taskB: Task = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Préparer la démo',
  description: '',
  status: 'todo',
  created_at: '2026-12-05T11:00:00.000Z',
  updated_at: '2026-12-05T11:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Route les appels fetch selon la méthode HTTP et l'URL. */
function routeFetch(routes: {
  GET?: () => Response | Promise<Response>;
  PATCH?: (id: string, body: unknown) => Response | Promise<Response>;
  DELETE?: (id: string) => Response | Promise<Response>;
}) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const id = url.split('/tasks/')[1] ?? '';
    if (method === 'GET' && routes.GET) return routes.GET();
    if (method === 'PATCH' && routes.PATCH) {
      return routes.PATCH(id, JSON.parse(init?.body as string));
    }
    if (method === 'DELETE' && routes.DELETE) return routes.DELETE(id);
    throw new Error(`Route non prévue : ${method} ${url}`);
  });
}

function flushAll() {
  return flushPromises();
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('TaskList', () => {
  it('affiche un message de liste vide au démarrage quand GET /tasks renvoie []', async () => {
    const fetchMock = routeFetch({ GET: () => jsonResponse([]) });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList);
    await flushAll();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/tasks$/);
    expect(init.method).toBe('GET');
    expect(wrapper.find('.list-empty').text()).toContain('Aucune tâche');
    expect(wrapper.findAll('li')).toHaveLength(0);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('affiche titre, description et case à cocher pour chaque tâche', async () => {
    vi.stubGlobal('fetch', routeFetch({ GET: () => jsonResponse([taskA, taskB]) }));

    const wrapper = mount(TaskList);
    await flushAll();

    const items = wrapper.findAll('li');
    expect(items).toHaveLength(2);
    expect(items[0].text()).toContain('Acheter du pain');
    expect(items[0].text()).toContain('Baguette tradition');
    expect(items[0].find('input[type="checkbox"]').exists()).toBe(true);
  });

  it('la case envoie PATCH {status} et reflète la réponse ; décocher repasse à todo', async () => {
    const fetchMock = routeFetch({
      GET: () => jsonResponse([taskA]),
      PATCH: (id, body) =>
        jsonResponse({ ...taskA, id, status: (body as { status: string }).status }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList);
    await flushAll();

    const checkbox = wrapper.find('input[type="checkbox"]');
    await checkbox.setValue(true);
    await flushAll();

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toMatch(/\/tasks\/11111111-1111-4111-8111-111111111111$/);
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ status: 'done' });
    expect((checkbox.element as HTMLInputElement).checked).toBe(true);
    expect(wrapper.find('.is-done').exists()).toBe(true);

    await checkbox.setValue(false);
    await flushAll();
    const [, init2] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(JSON.parse(init2.body as string)).toEqual({ status: 'todo' });
    expect(wrapper.find('.is-done').exists()).toBe(false);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('si la mise à jour du statut échoue, la case revient à son état réel et un message apparaît', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch({
        GET: () => jsonResponse([taskA]),
        PATCH: () => jsonResponse({ error: 'Task not found' }, 404),
      })
    );

    const wrapper = mount(TaskList);
    await flushAll();

    const checkbox = wrapper.find('input[type="checkbox"]');
    await checkbox.setValue(true);
    await flushAll();

    expect((checkbox.element as HTMLInputElement).checked).toBe(false);
    expect(wrapper.find('.list-error').text()).toContain('Task not found');
  });

  it('le bouton Supprimer envoie DELETE et retire la tâche de la liste', async () => {
    const fetchMock = routeFetch({
      GET: () => jsonResponse([taskA, taskB]),
      DELETE: () => new Response(null, { status: 204 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList);
    await flushAll();
    expect(wrapper.findAll('li')).toHaveLength(2);

    const deleteButton = wrapper.findAll('.task-delete')[0];
    await deleteButton.trigger('click');
    await flushAll();

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toMatch(/\/tasks\/11111111-1111-4111-8111-111111111111$/);
    expect(init.method).toBe('DELETE');
    const items = wrapper.findAll('li');
    expect(items).toHaveLength(1);
    expect(items[0].text()).toContain('Préparer la démo');
    expect(console.error).not.toHaveBeenCalled();
  });

  it('si la suppression échoue, la tâche reste affichée et un message est donné', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch({
        GET: () => jsonResponse([taskA]),
        DELETE: () => jsonResponse({ error: 'Task not found' }, 404),
      })
    );

    const wrapper = mount(TaskList);
    await flushAll();
    await wrapper.find('.task-delete').trigger('click');
    await flushAll();

    expect(wrapper.findAll('li')).toHaveLength(1);
    expect(wrapper.find('.list-error').text()).toContain('Task not found');
  });

  it('édition inline : clic sur le titre → input, Entrée envoie PATCH {title}', async () => {
    const fetchMock = routeFetch({
      GET: () => jsonResponse([taskA]),
      PATCH: (_id, body) => jsonResponse({ ...taskA, ...(body as object) }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList, { attachTo: document.body });
    await flushAll();

    await wrapper.find('.task-title').trigger('click');
    await flushAll();
    const input = wrapper.find('.task-edit-input');
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe('Acheter du pain');

    await input.setValue('  Acheter des croissants  ');
    await input.trigger('keydown', { key: 'Enter' });
    await flushAll();

    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ title: 'Acheter des croissants' });
    expect(wrapper.find('.task-edit-input').exists()).toBe(false);
    expect(wrapper.find('.task-title').text()).toContain('Acheter des croissants');
    wrapper.unmount();
  });

  it('édition inline : Échap annule sans appeler l’API', async () => {
    const fetchMock = routeFetch({ GET: () => jsonResponse([taskA]) });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList, { attachTo: document.body });
    await flushAll();

    await wrapper.find('.task-title').trigger('click');
    await flushAll();
    const input = wrapper.find('.task-edit-input');
    await input.setValue('Autre texte');
    await input.trigger('keydown', { key: 'Escape' });
    await flushAll();

    expect(fetchMock).toHaveBeenCalledTimes(1); // seulement le GET initial
    expect(wrapper.find('.task-edit-input').exists()).toBe(false);
    expect(wrapper.find('.task-title').text()).toContain('Acheter du pain');
    wrapper.unmount();
  });

  it('édition inline : titre inchangé ou vide-après-trim ne déclenche pas de PATCH identique', async () => {
    const fetchMock = routeFetch({ GET: () => jsonResponse([taskA]) });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList, { attachTo: document.body });
    await flushAll();

    await wrapper.find('.task-title').trigger('click');
    await flushAll();
    await wrapper.find('.task-edit-input').trigger('keydown', { key: 'Enter' });
    await flushAll();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(wrapper.find('.task-edit-input').exists()).toBe(false);
    wrapper.unmount();
  });

  it('édition inline : un titre refusé par le serveur reste en édition avec un message', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch({
        GET: () => jsonResponse([taskA]),
        PATCH: () => jsonResponse({ errors: ['Title must be at least 3 characters'] }, 400),
      })
    );

    const wrapper = mount(TaskList, { attachTo: document.body });
    await flushAll();

    await wrapper.find('.task-title').trigger('click');
    await flushAll();
    const input = wrapper.find('.task-edit-input');
    await input.setValue('ab');
    await input.trigger('keydown', { key: 'Enter' });
    await flushAll();

    expect(wrapper.find('.task-edit-input').exists()).toBe(true);
    expect(wrapper.find('.task-edit-input').attributes('aria-invalid')).toBe('true');
    expect(wrapper.find('#task-edit-error-11111111-1111-4111-8111-111111111111').text()).toContain(
      'at least 3'
    );
    wrapper.unmount();
  });

  it('recharge la liste quand refreshKey change (après création)', async () => {
    const fetchMock = routeFetch({
      GET: () => jsonResponse([taskA]),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(TaskList, { props: { refreshKey: 0 } });
    await flushAll();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await wrapper.setProps({ refreshKey: 1 });
    await flushAll();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(wrapper.findAll('li')).toHaveLength(1);
  });

  it('affiche une erreur si le chargement initial échoue', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const wrapper = mount(TaskList);
    await flushAll();

    expect(wrapper.find('.list-error').text()).toContain('Impossible de joindre le serveur');
    expect(console.error).toHaveBeenCalled();
  });
});

import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TaskForm from './TaskForm.vue';

const createdTask = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Préparer la démo',
  description: 'Slides + démo live',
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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TaskForm', () => {
  it('affiche une erreur de validation et n’appelle pas l’API si le titre est vide', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(TaskForm);

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
    const alert = wrapper.find('#task-title-error');
    expect(alert.exists()).toBe(true);
    expect(alert.text()).toContain('obligatoire');
    expect(wrapper.find('#task-title').attributes('aria-invalid')).toBe('true');
  });

  it('ne pose aria-describedby que lorsqu’une erreur de titre est affichée', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const wrapper = mount(TaskForm);

    // Pas d'erreur : l'attribut ne doit pas référencer un élément absent du DOM.
    expect(wrapper.find('#task-title').attributes('aria-describedby')).toBeUndefined();

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('#task-title').attributes('aria-describedby')).toBe('task-title-error');
    expect(wrapper.find('#task-title-error').exists()).toBe(true);
  });

  it('considère un titre composé d’espaces comme vide', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(TaskForm);

    await wrapper.find('#task-title').setValue('   ');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(wrapper.find('#task-title-error').exists()).toBe(true);
  });

  it('envoie titre + description, vide les champs et émet "created" après succès', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(createdTask, 201));
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(TaskForm);

    await wrapper.find('#task-title').setValue('Préparer la démo');
    await wrapper.find('#task-description').setValue('Slides + démo live');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual({
      title: 'Préparer la démo',
      description: 'Slides + démo live',
    });
    expect((wrapper.find('#task-title').element as HTMLInputElement).value).toBe('');
    expect((wrapper.find('#task-description').element as HTMLTextAreaElement).value).toBe('');
    expect(wrapper.find('[role="status"]').text()).toContain('Préparer la démo');
    expect(wrapper.emitted('created')?.[0]).toEqual([createdTask]);
  });

  it('affiche le message d’erreur de l’API et conserve la saisie en cas d’échec', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ errors: ['title is too long'] }, 400));
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(TaskForm);

    await wrapper.find('#task-title').setValue('Titre');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('[role="alert"].form-error').text()).toBe('title is too long');
    expect((wrapper.find('#task-title').element as HTMLInputElement).value).toBe('Titre');
    expect(wrapper.emitted('created')).toBeUndefined();
  });

  it('désactive le bouton pendant l’envoi', async () => {
    let resolveFetch: (value: Response) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (resolveFetch = resolve)))
    );
    const wrapper = mount(TaskForm);

    await wrapper.find('#task-title').setValue('Titre');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('button').attributes('disabled')).toBeDefined();

    resolveFetch(jsonResponse(createdTask, 201));
    await flushPromises();
    expect(wrapper.find('button').attributes('disabled')).toBeUndefined();
  });
});

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { ApiError, deleteTask, getTasks, updateTask } from '../services/api';
import type { Task } from '../types/task';

/**
 * Incrémenter cette valeur depuis le parent demande un rechargement de la liste
 * (par exemple après la création d'une tâche dans TaskForm).
 */
const props = withDefaults(defineProps<{ refreshKey?: number }>(), { refreshKey: 0 });

const tasks = ref<Task[]>([]);
const loading = ref(true);
const loadError = ref('');
const actionError = ref('');
/** Ids des tâches dont une requête de mise à jour / suppression est en cours. */
const pendingIds = ref<Set<string>>(new Set());

const editingId = ref<string | null>(null);
const editTitle = ref('');
const editInput = ref<HTMLInputElement[]>([]);
const editError = ref('');

function setPending(id: string, pending: boolean): void {
  const next = new Set(pendingIds.value);
  if (pending) {
    next.add(id);
  } else {
    next.delete(id);
  }
  pendingIds.value = next;
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

async function loadTasks(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    tasks.value = await getTasks();
  } catch (err) {
    console.error('Chargement des tâches impossible', err);
    loadError.value = errorText(err, 'Les tâches n’ont pas pu être chargées.');
  } finally {
    loading.value = false;
  }
}

async function toggleDone(task: Task, event: Event): Promise<void> {
  const checkbox = event.target as HTMLInputElement;
  const nextStatus = checkbox.checked ? 'done' : 'todo';
  actionError.value = '';
  setPending(task.id, true);
  try {
    const updated = await updateTask(task.id, { status: nextStatus });
    replaceTask(updated);
  } catch (err) {
    console.error('Mise à jour du statut impossible', err);
    // La case reflète l'état réel : on la remet à l'état précédent.
    checkbox.checked = task.status === 'done';
    actionError.value = errorText(err, 'La tâche n’a pas pu être mise à jour.');
  } finally {
    setPending(task.id, false);
  }
}

async function removeTask(task: Task): Promise<void> {
  actionError.value = '';
  setPending(task.id, true);
  try {
    await deleteTask(task.id);
    tasks.value = tasks.value.filter((t) => t.id !== task.id);
  } catch (err) {
    console.error('Suppression impossible', err);
    actionError.value = errorText(err, 'La tâche n’a pas pu être supprimée.');
  } finally {
    setPending(task.id, false);
  }
}

function replaceTask(updated: Task): void {
  tasks.value = tasks.value.map((t) => (t.id === updated.id ? updated : t));
}

async function startEdit(task: Task): Promise<void> {
  editingId.value = task.id;
  editTitle.value = task.title;
  editError.value = '';
  await nextTick();
  editInput.value[0]?.focus();
}

function cancelEdit(): void {
  editingId.value = null;
  editTitle.value = '';
  editError.value = '';
}

async function saveEdit(task: Task): Promise<void> {
  const title = editTitle.value.trim();
  if (title === task.title) {
    cancelEdit();
    return;
  }
  setPending(task.id, true);
  try {
    const updated = await updateTask(task.id, { title });
    replaceTask(updated);
    cancelEdit();
  } catch (err) {
    console.error('Modification du titre impossible', err);
    // On reste en édition pour que l'utilisateur corrige sa saisie.
    editError.value = errorText(err, 'Le titre n’a pas pu être modifié.');
  } finally {
    setPending(task.id, false);
  }
}

function onEditKeydown(event: KeyboardEvent, task: Task): void {
  if (event.key === 'Enter') {
    event.preventDefault();
    void saveEdit(task);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    cancelEdit();
  }
}

onMounted(loadTasks);

watch(
  () => props.refreshKey,
  (current, previous) => {
    if (current !== previous) {
      void loadTasks();
    }
  }
);
</script>

<template>
  <section class="task-list" aria-labelledby="task-list-title">
    <h2 id="task-list-title">Mes tâches</h2>

    <p v-if="loading" role="status">Chargement des tâches…</p>
    <p v-else-if="loadError" class="list-error" role="alert">{{ loadError }}</p>
    <p v-else-if="tasks.length === 0" class="list-empty">Aucune tâche pour le moment.</p>

    <p v-if="actionError" class="list-error" role="alert">{{ actionError }}</p>

    <ul v-if="!loading && tasks.length > 0" class="task-items">
      <li v-for="task in tasks" :key="task.id" class="task-item">
        <div class="task-main">
          <input
            :id="`task-done-${task.id}`"
            class="task-checkbox"
            type="checkbox"
            :checked="task.status === 'done'"
            :disabled="pendingIds.has(task.id)"
            :aria-label="`Terminée : ${task.title}`"
            @change="toggleDone(task, $event)"
          />

          <div class="task-body">
            <template v-if="editingId === task.id">
              <label class="sr-only" :for="`task-edit-${task.id}`">Nouveau titre</label>
              <input
                :id="`task-edit-${task.id}`"
                ref="editInput"
                v-model="editTitle"
                class="task-edit-input"
                type="text"
                autocomplete="off"
                :aria-invalid="editError ? 'true' : 'false'"
                :aria-describedby="editError ? `task-edit-error-${task.id}` : undefined"
                :disabled="pendingIds.has(task.id)"
                @keydown="onEditKeydown($event, task)"
              />
              <p
                v-if="editError"
                :id="`task-edit-error-${task.id}`"
                class="list-error"
                role="alert"
              >
                {{ editError }}
              </p>
              <p class="edit-hint">Entrée pour enregistrer, Échap pour annuler.</p>
            </template>
            <template v-else>
              <button type="button" class="task-title" @click="startEdit(task)">
                <span :class="{ 'is-done': task.status === 'done' }">{{ task.title }}</span>
              </button>
              <p v-if="task.description" class="task-description">{{ task.description }}</p>
            </template>
          </div>

          <button
            type="button"
            class="task-delete"
            :disabled="pendingIds.has(task.id)"
            :aria-label="`Supprimer la tâche « ${task.title} »`"
            @click="removeTask(task)"
          >
            Supprimer
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.task-list {
  max-width: 60rem;
  margin: 0 auto;
  padding: 0 1rem 2rem;
}

.task-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
}

.task-item {
  border: 1px solid #c9c9c9;
  border-radius: 0.5rem;
  padding: 0.75rem;
}

.task-main {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.task-checkbox {
  flex: 0 0 auto;
  width: 1.5rem;
  height: 1.5rem;
  margin-top: 0.1rem;
  cursor: pointer;
}

.task-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.task-title {
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: text;
  overflow-wrap: anywhere;
}

.task-title .is-done {
  text-decoration: line-through;
  color: #4b4b4b;
}

.task-description {
  margin: 0;
  color: #4b4b4b;
  overflow-wrap: anywhere;
}

.task-edit-input {
  box-sizing: border-box;
  width: 100%;
  padding: 0.4rem;
  font: inherit;
  border: 1px solid #6b6b6b;
  border-radius: 0.25rem;
}

.edit-hint {
  margin: 0;
  font-size: 0.875rem;
  color: #4b4b4b;
}

.list-error {
  color: #b91c1c;
  margin: 0.25rem 0;
}

.list-empty,
.task-list > p[role='status'] {
  color: #4b4b4b;
}

.task-delete {
  flex: 0 0 auto;
  padding: 0.4rem 0.75rem;
  font: inherit;
  cursor: pointer;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

input:focus-visible,
button:focus-visible {
  outline: 3px solid #2563eb;
  outline-offset: 2px;
}

button:disabled,
input:disabled {
  cursor: wait;
  opacity: 0.7;
}

/* Desktop : grille de 2 colonnes minimum */
@media (min-width: 768px) {
  .task-items {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Mobile : liste empilée, cases et boutons faciles à toucher */
@media (max-width: 480px) {
  .task-delete {
    padding: 0.5rem 0.75rem;
  }
}
</style>

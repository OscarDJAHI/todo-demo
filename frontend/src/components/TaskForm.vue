<script setup lang="ts">
import { ref } from 'vue';
import { ApiError, createTask } from '../services/api';
import type { Task } from '../types/task';

const emit = defineEmits<{
  created: [task: Task];
}>();

const title = ref('');
const description = ref('');
const titleError = ref('');
const submitting = ref(false);
const successMessage = ref('');
const errorMessage = ref('');

/** Valide le titre (obligatoire, non vide après trim). Renvoie true si valide. */
function validate(): boolean {
  titleError.value = title.value.trim() === '' ? 'Le titre est obligatoire.' : '';
  return titleError.value === '';
}

function resetForm(): void {
  title.value = '';
  description.value = '';
  titleError.value = '';
}

async function onSubmit(): Promise<void> {
  successMessage.value = '';
  errorMessage.value = '';
  if (!validate()) {
    return;
  }

  submitting.value = true;
  try {
    const task = await createTask({
      title: title.value.trim(),
      description: description.value.trim(),
    });
    resetForm();
    successMessage.value = `La tâche « ${task.title} » a été créée.`;
    emit('created', task);
  } catch (err) {
    errorMessage.value =
      err instanceof ApiError ? err.message : 'Une erreur inattendue est survenue.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="task-form" aria-labelledby="task-form-title">
    <h2 id="task-form-title">Nouvelle tâche</h2>

    <form novalidate @submit.prevent="onSubmit">
      <div class="field">
        <label for="task-title">Titre <span aria-hidden="true">*</span></label>
        <input
          id="task-title"
          v-model="title"
          type="text"
          name="title"
          autocomplete="off"
          required
          aria-required="true"
          :aria-invalid="titleError ? 'true' : 'false'"
          :aria-describedby="titleError ? 'task-title-error' : undefined"
        />
        <p v-if="titleError" id="task-title-error" class="field-error" role="alert">
          {{ titleError }}
        </p>
      </div>

      <div class="field">
        <label for="task-description">Description</label>
        <textarea
          id="task-description"
          v-model="description"
          name="description"
          rows="3"
        ></textarea>
      </div>

      <button type="submit" :disabled="submitting">
        {{ submitting ? 'Ajout en cours…' : 'Ajouter' }}
      </button>
    </form>

    <p v-if="successMessage" class="form-status form-success" role="status">
      {{ successMessage }}
    </p>
    <p v-if="errorMessage" class="form-status form-error" role="alert">
      {{ errorMessage }}
    </p>
  </section>
</template>

<style scoped>
.task-form {
  max-width: 36rem;
  margin: 0 auto 2rem;
  padding: 1rem;
  border: 1px solid #c9c9c9;
  border-radius: 0.5rem;
}

.field {
  display: flex;
  flex-direction: column;
  margin-bottom: 1rem;
}

label {
  font-weight: 600;
  margin-bottom: 0.25rem;
}

input,
textarea {
  box-sizing: border-box;
  width: 100%;
  padding: 0.5rem;
  font: inherit;
  border: 1px solid #6b6b6b;
  border-radius: 0.25rem;
}

input:focus-visible,
textarea:focus-visible,
button:focus-visible {
  outline: 3px solid #2563eb;
  outline-offset: 2px;
}

input[aria-invalid='true'] {
  border-color: #b91c1c;
}

.field-error,
.form-error {
  color: #b91c1c;
  margin: 0.25rem 0 0;
}

.form-success {
  color: #15672b;
  margin: 1rem 0 0;
}

button {
  padding: 0.5rem 1.25rem;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button:disabled {
  cursor: wait;
  opacity: 0.7;
}

@media (max-width: 480px) {
  .task-form {
    padding: 0.75rem;
  }

  button {
    width: 100%;
  }
}
</style>

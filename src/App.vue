<script setup lang="ts">
// Composant racine du frontend Todo Demo.
import TaskForm from './components/TaskForm.vue';
</script>

<template>
  <header>
    <h1>Todo Demo</h1>
  </header>
  <main>
    <TaskForm />
    <p>La liste des tâches arrivera dans une prochaine carte.</p>
  </main>
</template>

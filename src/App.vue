<script setup lang="ts">
// Composant racine du frontend Todo Demo.
import { ref } from 'vue';
import TaskForm from './components/TaskForm.vue';
import TaskList from './components/TaskList.vue';

// Incrémenté à chaque création réussie : la liste se recharge.
const listRefreshKey = ref(0);

function onTaskCreated(): void {
  listRefreshKey.value += 1;
}
</script>

<template>
  <header>
    <h1>Todo Demo</h1>
  </header>
  <main>
    <TaskForm @created="onTaskCreated" />
    <TaskList :refresh-key="listRefreshKey" />
  </main>
</template>

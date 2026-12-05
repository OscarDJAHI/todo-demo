import { expect, test, type Page } from '@playwright/test';
import { fetchTaskStatus, fetchTaskTitles, resetTasks, seedTask } from './helpers';

/**
 * Recette E2E – UI CRUD des tâches (EPIC E3).
 * Chaque test remet la base à zéro (API) avant de démarrer : aucun test ne dépend d'un autre.
 */

test.beforeEach(async ({ request }) => {
  await resetTasks(request);
});

/** Sélecteurs centrés sur les rôles et libellés accessibles de l'UI. */
function taskItem(page: Page, title: string) {
  return page.getByRole('listitem').filter({ hasText: title });
}

function titleButton(page: Page, title: string) {
  return page.getByRole('button', { name: title, exact: true });
}

function doneCheckbox(page: Page, title: string) {
  return page.getByRole('checkbox', { name: `Terminée : ${title}` });
}

function deleteButton(page: Page, title: string) {
  return page.getByRole('button', { name: `Supprimer la tâche « ${title} »` });
}

function editInput(page: Page) {
  return page.getByRole('textbox', { name: 'Nouveau titre' });
}

async function createTaskViaForm(page: Page, title: string, description = ''): Promise<void> {
  await page.getByLabel(/^Titre/).fill(title);
  if (description) {
    await page.getByLabel('Description').fill(description);
  }
  await page.getByRole('button', { name: 'Ajouter' }).click();
}

test('S1 – créer une tâche via le formulaire et la voir dans la liste', async ({
  page,
  request,
}) => {
  const title = `Acheter du pain ${Date.now()}`;
  const description = 'Baguette tradition';

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mes tâches' })).toBeVisible();

  await createTaskViaForm(page, title, description);

  await expect(
    page.getByRole('status').filter({ hasText: `La tâche « ${title} » a été créée.` })
  ).toBeVisible();
  await expect(taskItem(page, title)).toBeVisible();
  await expect(taskItem(page, title)).toContainText(description);
  // Le formulaire est vidé après création réussie.
  await expect(page.getByLabel(/^Titre/)).toHaveValue('');

  // Persistance : la tâche existe côté serveur.
  await expect.poll(() => fetchTaskTitles(request)).toEqual([title]);
});

test('S1bis – le formulaire refuse un titre vide', async ({ page, request }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(
    page.getByRole('alert').filter({ hasText: 'Le titre est obligatoire.' })
  ).toBeVisible();
  expect(await fetchTaskTitles(request)).toEqual([]);
});

test('S2 – cocher une tâche la marque comme terminée et persiste le statut', async ({
  page,
  request,
}) => {
  const title = `Relire le rapport ${Date.now()}`;
  const task = await seedTask(request, { title });

  await page.goto('/');
  const checkbox = doneCheckbox(page, title);
  await expect(checkbox).toBeVisible();
  await expect(checkbox).not.toBeChecked();

  await checkbox.check();

  await expect(checkbox).toBeChecked();
  await expect(taskItem(page, title).locator('.is-done')).toBeVisible();
  await expect.poll(() => fetchTaskStatus(request, task.id)).toBe('done');

  // Après rechargement, l'état coché est conservé.
  await page.reload();
  await expect(doneCheckbox(page, title)).toBeChecked();
});

test('S3 – éditer le titre inline puis Entrée enregistre le nouveau titre', async ({
  page,
  request,
}) => {
  const oldTitle = `Titre initial ${Date.now()}`;
  const newTitle = `Titre modifié ${Date.now()}`;
  await seedTask(request, { title: oldTitle });

  await page.goto('/');
  await titleButton(page, oldTitle).click();

  await expect(editInput(page)).toBeFocused();
  await editInput(page).fill(newTitle);
  await editInput(page).press('Enter');

  await expect(titleButton(page, newTitle)).toBeVisible();
  await expect(titleButton(page, oldTitle)).toHaveCount(0);
  await expect.poll(() => fetchTaskTitles(request)).toEqual([newTitle]);
});

test('S3bis – Échap annule l’édition sans modifier le titre', async ({ page, request }) => {
  const title = `Titre stable ${Date.now()}`;
  await seedTask(request, { title });

  await page.goto('/');
  await titleButton(page, title).click();
  await editInput(page).fill('Titre jamais enregistré');
  await editInput(page).press('Escape');

  await expect(titleButton(page, title)).toBeVisible();
  await expect(editInput(page)).toHaveCount(0);
  expect(await fetchTaskTitles(request)).toEqual([title]);
});

test('S4 – supprimer une tâche la fait disparaître de la liste', async ({ page, request }) => {
  const keep = `Garder cette tâche ${Date.now()}`;
  const remove = `Supprimer cette tâche ${Date.now()}`;
  await seedTask(request, { title: keep });
  await seedTask(request, { title: remove });

  await page.goto('/');
  await expect(taskItem(page, remove)).toBeVisible();

  await deleteButton(page, remove).click();

  await expect(taskItem(page, remove)).toHaveCount(0);
  await expect(taskItem(page, keep)).toBeVisible();
  await expect.poll(() => fetchTaskTitles(request)).toEqual([keep]);
});

test('S5 – flux complet : créer 2 tâches, en cocher une, éditer l’autre, en supprimer une', async ({
  page,
  request,
}) => {
  const first = `Premier flux ${Date.now()}`;
  const second = `Second flux ${Date.now()}`;
  const renamed = `Second flux renommé ${Date.now()}`;

  await page.goto('/');

  // 1. Créer deux tâches via le formulaire.
  await createTaskViaForm(page, first);
  await expect(taskItem(page, first)).toBeVisible();
  await createTaskViaForm(page, second);
  await expect(taskItem(page, second)).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);

  // 2. Cocher la première.
  await doneCheckbox(page, first).check();
  await expect(doneCheckbox(page, first)).toBeChecked();

  // 3. Éditer la seconde.
  await titleButton(page, second).click();
  await editInput(page).fill(renamed);
  await editInput(page).press('Enter');
  await expect(titleButton(page, renamed)).toBeVisible();

  // 4. Supprimer la première.
  await deleteButton(page, first).click();
  await expect(taskItem(page, first)).toHaveCount(0);

  // 5. État final : une seule tâche, renommée, cohérente avec la base.
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(titleButton(page, renamed)).toBeVisible();
  await expect.poll(() => fetchTaskTitles(request)).toEqual([renamed]);
});

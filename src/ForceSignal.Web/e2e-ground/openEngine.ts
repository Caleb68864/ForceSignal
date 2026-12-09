import { expect, type Page } from '@playwright/test';

/**
 * Opens Home, then New game, and picks a ground engine.
 *
 * The engine buttons appear only once `/api/features` has answered. A read that fails - a dev server
 * still optimising its dependencies on the first load, say - hides them and offers Check Again, which
 * is the app's own remedy, so it is used here rather than failing on a transient the screen already
 * handles. A read that keeps failing still fails the test, on the expectation below.
 */
export async function openEngine(page: Page, engine: 'Dirtside II' | 'StarGrunt II') {
  await page.goto('/');
  // The system is chosen on the New game screen now, not by a toggle in the header.
  await page.getByRole('button', { name: 'Start a new game' }).click();
  const button = page.getByRole('button', { name: engine });
  const checkAgain = page.getByRole('button', { name: 'Check Again' });
  await expect(button.or(checkAgain)).toBeVisible({ timeout: 30_000 });
  if (await checkAgain.isVisible()) {
    await checkAgain.click();
  }

  await expect(button).toBeVisible({ timeout: 30_000 });
  await button.click();
}

/**
 * StarGrunt, from the New game screen to a board with a squad a side on the table (Phase 5).
 * Start Game needs only a name now; the Leadership range goes in on the Numbers sheet and the squads
 * on the Forces sheet. The values are invented for the browser check.
 */
export async function setUpStarGrunt(page: Page, options: { squads?: boolean } = {}) {
  await openEngine(page, 'StarGrunt II');
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Edit Numbers' }).click();
  await page.getByLabel('Lowest Leadership Value').fill('1');
  await page.getByLabel('Highest Leadership Value').fill('3');
  await page.getByRole('button', { name: 'Save numbers' }).click();
  if (options.squads === false) return;
  await page.getByRole('button', { name: 'Edit Forces' }).click();
  for (const [name, side] of [['Alpha Squad', 'blue'], ['Bravo Squad', 'red']]) {
    await addStarGruntSquad(page, name, side);
    await expect(page.getByText(`${name} joined ${side}.`)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Back to the board' }).click();
}

export async function addStarGruntSquad(page: Page, name: string, side: string) {
  const add = page.getByLabel('Add a unit');
  await add.getByLabel('Name').fill(name);
  await add.getByLabel('Side').fill(side);
  await add.getByLabel('Quality').selectOption({ label: 'D8' });
  await add.getByLabel('Leadership').selectOption({ label: '2' });
  await add.getByLabel('Figures').fill('4');
  await add.getByLabel('Armour').selectOption({ label: 'D8' });
  await add.getByLabel('Impact').selectOption({ label: 'D8' });
  await add.getByRole('button', { name: 'Add Squad' }).click();
}

export async function addDirtsidePlatoon(page: Page, name: string, side: string) {
  const add = page.getByLabel('Add platoon');
  await add.getByLabel('Name', { exact: true }).fill(name);
  await add.getByLabel('Side').fill(side);
  await add.getByRole('spinbutton', { name: 'Signature', exact: true }).fill('3');
  await add.getByRole('spinbutton', { name: 'Armour', exact: true }).fill('3');
  await add.getByRole('spinbutton', { name: 'Movement', exact: true }).fill('12');
  await add.getByRole('button', { name: 'Add Platoon' }).click();
}

/** Dirtside, from New game to a board with a platoon a side; `walk` types an invented firer walk first. */
export async function setUpDirtside(page: Page, options: { walk?: boolean; platoons?: boolean } = {}) {
  await openEngine(page, 'Dirtside II');
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Start Game' }).click();
  if (options.walk) {
    await page.getByRole('button', { name: 'Edit Numbers' }).click();
    await page.getByLabel('Firer walk: rungs up at close').fill('1');
    await page.getByLabel('Rungs down at long').fill('1');
    await page.getByLabel('Rungs down moving over half').fill('1');
    await page.getByRole('button', { name: 'Save numbers' }).click();
  }
  if (options.platoons === false) return;
  await page.getByRole('button', { name: 'Edit Forces' }).click();
  for (const [name, side] of [['Anvil', 'blue'], ['Hammer', 'red']]) {
    await addDirtsidePlatoon(page, name, side);
    await expect(page.getByLabel('Platoons').getByText(name).first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'Back to the board' }).click();
}

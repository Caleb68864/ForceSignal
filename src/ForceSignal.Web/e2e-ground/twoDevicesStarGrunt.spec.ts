// One StarGrunt table on two devices: the game started on one is opened on the other from its game
// code, and a change made on either reaches the other without a reload.
import { expect, test } from '@playwright/test';
import { addStarGruntSquad, openEngine, setUpStarGrunt } from './openEngine.ts';

test('a StarGrunt game is played from two devices', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  const second = await (await browser.newContext()).newPage();
  const problems: string[] = [];
  for (const page of [first, second]) {
    page.on('pageerror', (error) => problems.push(error.message));
  }

  await setUpStarGrunt(first, { squads: false });
  await first.getByRole('button', { name: 'Edit This device' }).click();
  await expect(first.getByTestId('app-header').getByText('Link live')).toBeVisible();
  await first.getByRole('button', { name: 'Show Game Code' }).click();
  const code = (await first.locator('.room-code').innerText()).trim();
  await first.getByRole('button', { name: 'Back to the board' }).click();

  await openEngine(second, 'StarGrunt II');
  await second.getByLabel('Game code').fill(code);
  await second.getByRole('button', { name: 'Join Game' }).click();
  await expect(second.getByText(/^Joined /)).toBeVisible();
  await second.getByRole('button', { name: 'Edit This device' }).click();
  await expect(second.getByTestId('app-header').getByText('Link live')).toBeVisible();
  await second.getByRole('button', { name: 'Back to the board' }).click();

  // A squad added on each device appears on the other.
  await first.getByRole('button', { name: 'Edit Forces' }).click();
  await addStarGruntSquad(first, 'Alpha Squad', 'blue');
  await second.getByRole('button', { name: 'Edit Forces' }).click();
  await expect(second.getByRole('button', { name: 'Edit Alpha Squad' })).toBeVisible();
  await addStarGruntSquad(second, 'Bravo Squad', 'red');
  await expect(first.getByRole('button', { name: 'Edit Bravo Squad' })).toBeVisible();

  // The turn begun on one shows on the other, and so does the activation it then opens.
  await second.getByRole('button', { name: 'Back to the board' }).click();
  await second.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await expect(first.getByText('Turn 1', { exact: false }).first()).toBeVisible();
  await first.getByRole('button', { name: 'blue goes first', exact: true }).click();
  await first.getByRole('button', { name: 'Activate Alpha Squad' }).click();
  await expect(second.getByText('Alpha Squad is activated')).toBeVisible();

  expect(problems).toEqual([]);
});

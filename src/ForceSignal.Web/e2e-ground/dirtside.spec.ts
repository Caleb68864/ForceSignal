// A Dirtside game played through the real screen against a real API: create it with the players'
// own dice, put a platoon a side on the table, and take one activation through to its end.
import { expect, test } from '@playwright/test';
import { setUpDirtside } from './openEngine.ts';

test('a Dirtside game is created, armed and plays an activation', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));

  // The players' own firer walk (invented here), typed on the Numbers sheet.
  await setUpDirtside(page, { walk: true });

  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await page.getByRole('button', { name: 'blue Goes First', exact: true }).click();
  await page.getByRole('button', { name: 'Activate Anvil' }).click();
  const activation = page.getByLabel('Activation');
  await expect(activation.getByText('Anvil is activated')).toBeVisible();

  await activation.getByRole('button', { name: /^Move / }).first().click();
  await expect(activation.getByText('Every element has said what it is doing.')).toBeVisible();
  // End Activation sits with the Direct fire form on the activation screen (Phase 5).
  await activation.getByRole('button', { name: 'Direct fire', exact: true }).click();
  await activation.getByRole('button', { name: 'End Activation', exact: true }).click();
  await expect(page.getByText('Activation ended.')).toBeVisible();

  expect(problems).toEqual([]);
});

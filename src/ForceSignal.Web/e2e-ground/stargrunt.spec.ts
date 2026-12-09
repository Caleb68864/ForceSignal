// A StarGrunt game played through the real screen against a real API: create it with the players'
// Leadership Values, put a squad a side on the table, and take one activation through to its end.
import { expect, test } from '@playwright/test';
import { setUpStarGrunt } from './openEngine.ts';

test('a StarGrunt game is created, manned and plays an activation', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));

  await setUpStarGrunt(page);

  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await expect(page.getByText('Turn opened.')).toBeVisible();
  // The side with fewer units has the choice; with one a side either may be asked, so take
  // whichever button the screen offers.
  await page.getByRole('button', { name: 'blue goes first', exact: true }).click();
  await page.getByRole('button', { name: /^Activate (Alpha|Bravo) Squad$/ }).and(page.locator(':enabled')).first().click();
  const activation = page.getByLabel(/ activation$/);
  await expect(activation.getByText(/is activated/)).toBeVisible();

  await activation.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByText(/: Move\.$/)).toBeVisible();
  await activation.getByRole('button', { name: 'End Activation', exact: true }).click();
  await expect(page.getByText(/ is done\.$/)).toBeVisible();

  expect(problems).toEqual([]);
});

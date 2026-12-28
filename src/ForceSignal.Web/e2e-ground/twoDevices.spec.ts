// One Dirtside table on two devices: the game started on one is opened on the other from its game
// code, and a change made on either reaches the other without a reload.
import { expect, test } from '@playwright/test';
import { addDirtsidePlatoon, openEngine } from './openEngine.ts';

test('a Dirtside game is played from two devices', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  const second = await (await browser.newContext()).newPage();
  const problems: string[] = [];
  for (const page of [first, second]) {
    page.on('pageerror', (error) => problems.push(error.message));
  }

  for (const page of [first, second]) {
    page.on('dialog', (dialog) => void dialog.accept());
  }

  await openEngine(first, 'Dirtside II');
  await first.getByRole('button', { name: 'Start Game' }).click();
  // The game code and the link state live on the board's "This device" sheet.
  await first.getByRole('button', { name: 'Edit This device' }).click();
  await expect(first.getByTestId('app-header').getByText('Link live')).toBeVisible();
  await first.getByRole('button', { name: 'Show Game Code' }).click();
  const code = (await first.locator('.room-code').innerText()).trim();
  await first.getByRole('button', { name: 'Back to the board' }).click();

  await openEngine(second, 'Dirtside II');
  await second.getByLabel('Game code').fill(code);
  await second.getByRole('button', { name: 'Join Game' }).click();
  await expect(second.getByText(/^Joined /)).toBeVisible();
  await second.getByRole('button', { name: 'Edit This device' }).click();
  await expect(second.getByTestId('app-header').getByText('Link live')).toBeVisible();
  await second.getByRole('button', { name: 'Back to the board' }).click();

  // A platoon added on the first device appears on the second, and one added there on the first.
  await first.getByRole('button', { name: 'Edit Forces' }).click();
  await addDirtsidePlatoon(first, 'Anvil', 'blue');
  await second.getByRole('button', { name: 'Edit Forces' }).click();
  await expect(second.getByLabel('Platoons').getByText('Anvil').first()).toBeVisible();
  await addDirtsidePlatoon(second, 'Hammer', 'red');
  await expect(first.getByLabel('Platoons').getByText('Hammer').first()).toBeVisible();

  // Then the turn begun on the first shows on the second.
  await first.getByRole('button', { name: 'Back to the board' }).click();
  // The bar's own button (the board's copy would do too).
  await first.getByRole('button', { name: 'Next: Begin Turn', exact: true }).click();
  await expect(second.getByTestId('next-step').getByText(/^Turn 1 /)).toBeVisible();

  // A code with one character wrong opens nothing.
  const third = await (await browser.newContext()).newPage();
  await openEngine(third, 'Dirtside II');
  // The server folds case, so the last letter must change to a different letter, not just a different
  // case: a code ending in A (NOVA, DELTA, GAMMA, SIGMA, UMBRA, ZEBRA) turned into ...a opened the real game, and
  // this check failed about one run in eleven.
  const wrong = code.slice(0, -1) + (code.slice(-1).toLowerCase() === 'a' ? 'b' : 'a');
  await third.getByLabel('Game code').fill(wrong);
  await third.getByRole('button', { name: 'Join Game' }).click();
  await expect(third.getByText(/^That (room|game) code does not open a game on this server\.$/)).toBeVisible();

  expect(problems).toEqual([]);
});

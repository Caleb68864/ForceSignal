import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { inventedRules } from './fullThrustSeed.ts';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

function barAction(page: Page, name: string): Locator {
  return page.getByLabel('What to do next').getByRole('button', { name, exact: true });
}

async function assertOnScreen(locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error('The primary action has no bounding box');
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
}

async function assertHeaderOneRow(page: Page) {
  const box = await page.getByTestId('app-header').boundingBox();
  if (!box) throw new Error('The app header has no bounding box');
  expect(box.height).toBeLessThanOrEqual(64);
}

async function assertBoardShort(page: Page) {
  const board = page.getByRole('region', { name: 'Setup board' });
  const first = await board.locator('.setup-card').first().boundingBox();
  const last = await board.locator('.setup-card').last().boundingBox();
  if (!first || !last) throw new Error('The setup board cards have no bounding boxes');
  expect(last.y + last.height - first.y).toBeLessThanOrEqual(1.5 * 844);
}

async function checkStep(page: Page) {
  await assertHeaderOneRow(page);
  const bar = page.getByLabel('What to do next');
  const buttons = await bar.getByRole('button').count();
  if (buttons > 0) await assertOnScreen(bar.getByRole('button').first());
}

async function saveShip(page: Page, name: string, x: string, y: string, hull: string, thrust: string, noWeapon = false) {
  // The force card offers Add ships until there is a ship, then Edit your force.
  await page.getByRole('button', { name: /^(Add ships|Edit your force)$/ }).click();
  await page.getByRole('button', { name: 'Add ship', exact: true }).click();
  await page.getByLabel('Ship name').fill(name);
  await page.getByLabel('Thrust', { exact: true }).fill(thrust);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Hull boxes').fill(hull);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  if (noWeapon) await page.getByRole('button', { name: 'Remove', exact: true }).click();
  else await page.getByLabel('Range', { exact: true }).fill('72');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Course', { exact: true }).fill('6');
  await page.getByLabel('Position X').fill(x);
  await page.getByLabel('Position Y').fill(y);
  await page.getByRole('button', { name: 'Save ship', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Setup board' }).getByText(/^[12] ships?, /)).toBeVisible();
  await expect(page.getByRole('button', { name: `Edit ${name}`, exact: true })).toBeVisible();
  await page.getByLabel('Back to the board').click();
  await expect(page.getByRole('region', { name: 'Setup board' })).toBeVisible();
}

async function acceptNextDialog(page: Page) {
  page.once('dialog', (dialog) => void dialog.accept());
}

test('test_01_two_phones_walk_the_setup_board_from_a_new_room_to_start_battle', async ({ browser }) => {
  const profileDir = await mkdtemp(join(tmpdir(), 'forcesignal-invented-profile-'));
  const profileFile = join(profileDir, 'rules.json');
  await writeFile(profileFile, JSON.stringify(inventedRules), 'utf8');
  const hostContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();

  try {
    await host.goto('/');
    await host.getByRole('button', { name: 'Start a new game' }).click();
    await host.getByRole('group', { name: 'Game system' }).getByRole('button', { name: /Full Thrust/ }).click();
    await host.getByLabel('Display name').fill('Blue Admiral');
    await host.getByRole('button', { name: 'Create Match', exact: true }).click();
    await expect(host.getByRole('region', { name: 'Setup board' })).toBeVisible();
    await expect(host.getByLabel('What to do next').getByText(/Enter the rules numbers first/)).toBeVisible();
    await assertBoardShort(host);
    await checkStep(host);

    await host.getByRole('button', { name: 'Enter numbers', exact: true }).click();
    const profile = host.getByLabel('Rules profile');
    await profile.locator('input[type="file"]').setInputFiles(profileFile);
    await host.getByRole('button', { name: 'Save & Play Against This', exact: true }).click();
    await expect(host.getByRole('dialog', { name: 'Rules numbers' })).toBeHidden();
    await expect(host.getByRole('article', { name: 'Rules numbers' }).getByText('Done', { exact: true })).toBeVisible();
    await checkStep(host);

    const code = (await host.locator('.room-chip').innerText()).trim();
    await guest.goto('/');
    await guest.getByRole('button', { name: 'Join with a room code' }).click();
    await guest.getByLabel('Display name').fill('Red Admiral');
    await guest.getByLabel('Room code').fill(code);
    await guest.getByRole('button', { name: 'Join Match', exact: true }).click();
    await expect(guest.getByRole('region', { name: 'Setup board' })).toBeVisible();
    await expect(guest.getByRole('article', { name: 'Rules numbers' }).getByText('Set by the host', { exact: true })).toBeVisible();
    await guest.getByRole('button', { name: 'View numbers', exact: true }).click();
    await expect(guest.getByText('The host sets these.')).toBeVisible();
    await guest.getByLabel('Back to the board').click();
    await checkStep(guest);

    await saveShip(host, 'Valiant', '20', '30', '8', '4');
    await checkStep(host);
    await saveShip(guest, 'Crimson', '20', '22', '8', '4');
    await checkStep(guest);

    await barAction(guest, 'Ready').click();
    await expect(barAction(guest, 'Not ready')).toBeVisible();
    await assertOnScreen(barAction(guest, 'Not ready'));
    await barAction(guest, 'Not ready').click();
    await expect(barAction(guest, 'Ready')).toBeVisible();
    await guest.getByRole('button', { name: 'Edit your force', exact: true }).click();
    await guest.getByRole('button', { name: 'Edit Crimson', exact: true }).click();
    await guest.getByLabel('Ship name').fill('Crimson II');
    for (const name of ['Next', 'Next', 'Next']) await guest.getByRole('button', { name, exact: true }).click();
    await guest.getByRole('button', { name: 'Save ship', exact: true }).click();
    await expect(guest.getByRole('button', { name: 'Edit Crimson II', exact: true })).toBeVisible();
    await guest.getByLabel('Back to the board').click();
    await barAction(guest, 'Ready').click();
    await expect(barAction(guest, 'Not ready')).toBeVisible();
    await assertOnScreen(barAction(guest, 'Not ready'));

    await barAction(host, 'Ready').click();
    await expect(barAction(host, 'Start battle')).toBeVisible();
    // The editor currently clamps hull to a positive value; zero thrust with no weapons is its editable D9 warning case.
    await saveShip(guest, 'Drift test', '24', '28', '8', '0', true);
    await expect(guest.getByText('Drift test has thrust 0 and no weapons.', { exact: true })).toBeVisible();
    await expect(barAction(host, 'Start battle')).toBeVisible();
    await assertOnScreen(barAction(host, 'Start battle'));
    await guest.getByRole('button', { name: 'Edit your force', exact: true }).click();
    await acceptNextDialog(guest);
    await guest.getByRole('button', { name: 'Remove Drift test', exact: true }).click();
    await expect(guest.getByRole('button', { name: 'Edit Drift test', exact: true })).toHaveCount(0);
    await guest.getByLabel('Back to the board').click();

    await expect(barAction(host, 'Start battle')).toBeVisible();
    await expect(host.getByLabel('What to do next').getByText(/Start battle locks the rules numbers and the table\./)).toBeVisible();
    await expect(guest.getByLabel('What to do next').getByRole('button', { name: 'Start battle', exact: true })).toHaveCount(0);
    await checkStep(host);
    await checkStep(guest);
    await acceptNextDialog(host);
    await barAction(host, 'Start battle').click();
    await expect(host.getByLabel('What to do next').getByText('Order entry', { exact: false })).toBeVisible();
    await expect(guest.getByLabel('What to do next').getByText('Order entry', { exact: false })).toBeVisible();
    await checkStep(host);
    await checkStep(guest);
  } finally {
    await hostContext.close();
    await guestContext.close();
    await rm(profileDir, { recursive: true, force: true });
  }
});

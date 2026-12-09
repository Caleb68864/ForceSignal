// At phone size the button the table needs next is near the top, not under everything else
// (playtest M10).
import { expect, test, type Page } from '@playwright/test';
import { openSeededMatch } from './fullThrustSeed.ts';
import { openEngine } from './openEngine.ts';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function top(page: Page, label: string | RegExp) {
  const box = await page.getByLabel(label).first().boundingBox();
  return box?.y ?? Number.POSITIVE_INFINITY;
}

test('StarGrunt puts the activated unit above the roster', async ({ page }) => {
  await openEngine(page, 'StarGrunt II');
  const setup = page.getByLabel('StarGrunt setup');
  await setup.getByLabel('Lowest Leadership Value').fill('1');
  await setup.getByLabel('Highest Leadership Value').fill('3');
  await setup.getByRole('button', { name: 'Start Game' }).click();
  const add = page.getByLabel('Add a unit');
  for (const [name, side] of [['Alpha Squad', 'blue'], ['Bravo Squad', 'red']]) {
    await add.getByLabel('Name').fill(name);
    await add.getByLabel('Side').fill(side);
    await add.getByLabel('Quality').selectOption({ label: 'D8' });
    await add.getByLabel('Leadership').selectOption({ label: '2' });
    await add.getByLabel('Figures').fill('4');
    await add.getByLabel('Armour').selectOption({ label: 'D8' });
    await add.getByLabel('Impact').selectOption({ label: 'D8' });
    await add.getByRole('button', { name: 'Add Squad' }).click();
    await expect(page.getByText(`${name} joined ${side}.`)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await page.getByRole('button', { name: 'blue goes first', exact: true }).click();
  await page.getByRole('button', { name: 'Activate Alpha Squad' }).click();
  await expect(page.getByLabel('Alpha Squad activation')).toBeVisible();

  expect(await top(page, 'Alpha Squad activation')).toBeLessThan(await top(page, 'Activate Bravo Squad'));
  expect(await top(page, 'Alpha Squad fire')).toBeLessThan(await top(page, 'Activate Bravo Squad'));
});

test('Dirtside puts the activated platoon above the platoon list', async ({ page }) => {
  await openEngine(page, 'Dirtside II');
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Start Game' }).click();
  const add = page.getByLabel('Add platoon');
  for (const [name, side] of [['Anvil', 'blue'], ['Hammer', 'red']]) {
    await add.getByLabel('Name', { exact: true }).fill(name);
    await add.getByLabel('Side').fill(side);
    await add.getByRole('spinbutton', { name: 'Signature', exact: true }).fill('3');
    await add.getByRole('spinbutton', { name: 'Armour', exact: true }).fill('3');
    await add.getByRole('spinbutton', { name: 'Movement', exact: true }).fill('12');
    await add.getByRole('button', { name: 'Add Platoon' }).click();
    await expect(page.getByLabel('Platoons').getByText(name).first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await page.getByRole('button', { name: 'blue Goes First', exact: true }).click();
  await page.getByRole('button', { name: 'Activate Anvil' }).click();
  await expect(page.getByLabel('Activation', { exact: true })).toBeVisible();

  expect(await top(page, 'Activation')).toBeLessThan(await top(page, 'Platoons'));
});

test('the Join field is within the first viewport at 390x844 for both ground engines', async ({ page }) => {
  for (const engine of ['StarGrunt II', 'Dirtside II']) {
    await openEngine(page, engine);
    const code = page.getByLabel('Join a game').getByLabel('Game code');
    await expect(code).toBeVisible();
    const box = await code.boundingBox();
    if (!box) throw new Error(`${engine} Game code field has no bounding box`);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    // Back to Home through the header, so the next engine is chosen from New game as a player would.
    await page.getByRole('button', { name: 'Home' }).click();
  }
});

test('a Full Thrust ship card lays its readouts out three across', async ({ page, request }) => {
  await openSeededMatch(page, request);
  await page.getByRole('button', { name: 'Ships', exact: true }).click();
  const readouts = page.locator('article.ship-card .ship-readouts').first().locator(':scope > div');
  await expect(readouts.first()).toBeVisible();
  const tops = await readouts.evaluateAll((cells) => cells.slice(0, 3).map((cell) => Math.round(cell.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test('Full Thrust setup board keeps Ready close on a phone', async ({ page, request }) => {
  await openSeededMatch(page, request, { ready: false });
  const ready = page.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true });
  await expect(ready).toBeVisible();
  const readyBox = await ready.boundingBox();
  if (!readyBox) throw new Error('Ready has no bounding box');
  expect(readyBox.y + readyBox.height).toBeLessThanOrEqual(844);
  const board = page.getByRole('region', { name: 'Setup board' });
  await expect(board).toBeVisible();
  const boardBox = await board.boundingBox();
  if (!boardBox) throw new Error('Setup board has no bounding box');
  expect(boardBox.height).toBeLessThanOrEqual(844 * 1.5);
  await expect(page.locator('details.setup-shipyard')).toHaveCount(0);
});

test('the action bar takes under 15% of an 844px phone and stays 120px or less (Phase 2)', async ({ page, request }) => {
  await openSeededMatch(page, request);
  const bar = page.getByLabel('What to do next');
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  expect(box?.height ?? 999).toBeLessThanOrEqual(120);
  expect(box?.height ?? 999).toBeLessThan(844 * 0.15);
});

test.describe('a phone held sideways (playtest m18)', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test('the What to do next line takes no more than a sixth of the screen', async ({ page, request }) => {
    await openSeededMatch(page, request);
    const bar = page.getByLabel('What to do next');
    await expect(bar).toBeVisible();
    const box = await bar.boundingBox();
    expect(box?.height ?? 999).toBeLessThanOrEqual(390 / 6);
  });
});

test('the ground screens read in sentences, left-aligned, not centred amber capitals (playtest m19)', async ({ page }) => {
  await openEngine(page, 'Dirtside II');
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Start Game' }).click();
  const line = page.getByText(/^Chit pot:/);
  await expect(line).toBeVisible();

  const style = await line.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { transform: computed.textTransform, align: computed.textAlign };
  });
  expect(style).toEqual({ transform: 'none', align: 'left' });
});

test('a reload of a ground game comes back where the player was scrolled to (playtest p3)', async ({ page }) => {
  await openEngine(page, 'Dirtside II');
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Start Game' }).click();
  await expect(page.getByLabel('Add platoon')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(300);

  // The game is read from the server after the page loads, so the browser's own restoration runs
  // against the short setup screen and lands at the top.
  await page.route('**/api/dirtside/games/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.reload();
  await expect(page.getByLabel('Add platoon')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 5_000 }).toBeGreaterThan(1300);
});

test('a ground panel\'s rules reminder waits behind a "?" (playtest m19 follow-up)', async ({ page }) => {
  await openEngine(page, 'Dirtside II');
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Start Game' }).click();
  const reminder = page.getByText(/Every number here comes off your own record card/);
  await expect(page.getByLabel('Add platoon')).toBeVisible();
  await expect(reminder).toBeHidden();

  await page.locator('summary', { hasText: 'How a record card works' }).click();
  await expect(reminder).toBeVisible();
});

test('a ship row\'s actions sit on one line on a phone in Your force (second playtest pass)', async ({ page, request }) => {
  // Fleet setup: ship cards are gone from setup; the ship's Edit, Duplicate and Remove live on its row in Your force.
  await openSeededMatch(page, request, { ready: false });
  await page.getByRole('button', { name: 'Edit your force', exact: true }).click();
  const actions = page.locator('.fleet-ship').first().locator('button');
  await expect(actions.first()).toBeVisible();
  const tops = await actions.evaluateAll((buttons) => buttons.slice(0, 3).map((button) => Math.round(button.getBoundingClientRect().top)));
  expect(tops[0]).toBe(tops[1]);
  expect(tops[1]).toBe(tops[2]);
});

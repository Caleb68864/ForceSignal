// At phone size the button the table needs next is near the top, not under everything else
// (playtest M10).
import { expect, test, type Page } from '@playwright/test';
import { openSeededMatch } from './fullThrustSeed.ts';
import { openEngine, setUpDirtside, setUpStarGrunt } from './openEngine.ts';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function top(page: Page, label: string | RegExp) {
  const box = await page.getByLabel(label).first().boundingBox();
  return box?.y ?? Number.POSITIVE_INFINITY;
}

test('StarGrunt puts the activated unit above the roster', async ({ page }) => {
  await setUpStarGrunt(page);
  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await page.getByRole('button', { name: 'blue goes first', exact: true }).click();
  await page.getByRole('button', { name: 'Activate Alpha Squad' }).click();
  await expect(page.getByLabel('Alpha Squad activation')).toBeVisible();

  expect(await top(page, 'Alpha Squad activation')).toBeLessThan(await top(page, 'Activate Bravo Squad'));
  // Only the chosen action form is mounted (Phase 5), so pick Fire to compare it too.
  await page.getByLabel('Alpha Squad activation').getByRole('button', { name: 'Fire', exact: true }).click();
  expect(await top(page, 'Alpha Squad fire')).toBeLessThan(await top(page, 'Activate Bravo Squad'));
});

test('Dirtside puts the activated platoon above the platoon list', async ({ page }) => {
  await setUpDirtside(page);
  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await page.getByRole('button', { name: 'blue Goes First', exact: true }).click();
  await page.getByRole('button', { name: 'Activate Anvil' }).click();
  await expect(page.getByLabel('Anvil activation')).toBeVisible();

  expect(await top(page, 'Anvil activation')).toBeLessThan(await top(page, 'Platoons'));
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
  await setUpDirtside(page, { platoons: false });
  // The chit pot's state line on the setup board (Phase 5 moved it from the page to a card).
  const line = page.getByLabel('Chit pot', { exact: true }).locator('.ground-card-state');
  await expect(line).toBeVisible();

  const style = await line.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { transform: computed.textTransform, align: computed.textAlign };
  });
  expect(style.transform).toBe('none');
  // 'start' is left in a left-to-right page; the card text inherits it.
  expect(['left', 'start']).toContain(style.align);
});

test('a reload of a ground game comes back where the player was scrolled to (playtest p3)', async ({ page }) => {
  await setUpDirtside(page);
  await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
  await page.getByRole('button', { name: 'blue Goes First', exact: true }).click();
  await page.getByRole('button', { name: 'Activate Anvil' }).click();
  await expect(page.getByLabel('Anvil activation')).toBeVisible();
  // The play page is shorter than the old setup page was: scroll to the foot of whatever is there.
  const reach = await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); return Math.round(window.scrollY); });
  expect(reach).toBeGreaterThan(200);
  await page.waitForTimeout(300);

  // The game is read from the server after the page loads, so the browser's own restoration runs
  // against the short setup screen and lands at the top.
  await page.route('**/api/dirtside/games/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.reload();
  await expect(page.getByLabel('Anvil activation')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 5_000 }).toBeGreaterThan(reach * 0.8);
});

test('a ground panel\'s rules reminder waits behind a "?" (playtest m19 follow-up)', async ({ page }) => {
  await setUpDirtside(page, { platoons: false });
  await page.getByRole('button', { name: 'Edit Forces' }).click();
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

// The ground views are lazy chunks, so a reload has to wait for the chunk as well as the game before
// it can scroll. The chunk is held back here so a pass cannot come from one that arrived at once.
// Assumption: the Vite dev server serves each lazy view as a module whose URL ends in the view's file
// name (StarGruntView.tsx, DirtsideView.tsx), possibly with a ?t= query, which the pattern allows.
for (const engine of ['StarGrunt', 'Dirtside'] as const) {
  test(`${engine}: a reload comes back to the scroll position even when the lazy ground view is slow`, async ({ page }) => {
    if (engine === 'StarGrunt') {
      await setUpStarGrunt(page);
      await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
      await page.getByRole('button', { name: 'blue goes first', exact: true }).click();
      await page.getByRole('button', { name: 'Activate Alpha Squad' }).click();
      await expect(page.getByLabel('Alpha Squad activation')).toBeVisible();
    } else {
      await setUpDirtside(page);
      await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
      await page.getByRole('button', { name: 'blue Goes First', exact: true }).click();
      await page.getByRole('button', { name: 'Activate Anvil' }).click();
      await expect(page.getByLabel('Anvil activation')).toBeVisible();
    }
    const reach = await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); return Math.round(window.scrollY); });
    expect(reach).toBeGreaterThan(200);
    await page.waitForTimeout(300);

    let delayed = 0;
    await page.route(/\/(StarGruntView|DirtsideView)[^/]*$/, async (route) => {
      delayed += 1;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.reload();
    await expect(page.getByLabel(engine === 'StarGrunt' ? 'Alpha Squad activation' : 'Anvil activation')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 10_000 }).toBeGreaterThan(reach * 0.8);
    expect(delayed).toBeGreaterThan(0);
  });
}

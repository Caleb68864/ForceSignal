// axe-core over every main screen of all three games, at phone, tablet and desktop size. The
// playtest found no violations on master; this keeps it that way as the screens change.
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { openSeededMatch } from './fullThrustSeed.ts';
import { openEngine, setUpDirtside, setUpStarGrunt } from './openEngine.ts';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

type Violation = { id: string; impact: string | null; nodes: { target: string[] }[] };

async function violations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => {
    const result = await (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: Violation[] }> } })
      .axe.run(document, { resultTypes: ['violations'] });
    return result.violations;
  });
  return found.map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.slice(0, 3).map((node) => node.target.join(' ')).join(' | ')}`);
}

const sizes = [[390, 844, 'phone'], [820, 1180, 'tablet'], [1440, 900, 'desktop']] as const;

for (const [width, height, device] of sizes) {
  test.describe(`at ${device} size`, () => {
    test.use({ viewport: { width, height } });

    test('the start screen', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Start a new game' })).toBeVisible();
      expect(await violations(page)).toEqual([]);
      // The two screens that used to be one start form.
      await page.getByRole('button', { name: 'Start a new game' }).click();
      await expect(page.getByRole('button', { name: 'Create Match' })).toBeVisible();
      expect(await violations(page)).toEqual([]);
      await page.getByRole('button', { name: 'Home' }).click();
      await page.getByRole('button', { name: 'Join with a room code' }).click();
      await expect(page.getByRole('button', { name: 'Join Match' })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test('a Full Thrust match: ships, map and log', async ({ page, request }) => {
      await openSeededMatch(page, request);
      await page.getByRole('button', { name: 'Ships', exact: true }).click();
      await expect(page.locator('article.ship-card').first()).toBeVisible();
      expect(await violations(page)).toEqual([]);
      await page.getByRole('button', { name: 'Play Map', exact: true }).click();
      await expect(page.locator('.table-map')).toBeVisible();
      expect(await violations(page)).toEqual([]);
      await page.getByRole('button', { name: 'Log', exact: true }).click();
      expect(await violations(page)).toEqual([]);
    });

    test('a Dirtside game mid-activation', async ({ page }) => {
      await setUpDirtside(page);
      await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
      await page.getByRole('button', { name: 'blue Goes First', exact: true }).click();
      await page.getByRole('button', { name: 'Activate Anvil' }).click();
      await expect(page.getByLabel('Anvil activation')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test('a StarGrunt game mid-activation', async ({ page }) => {
      await setUpStarGrunt(page);
      await page.getByRole('button', { name: 'Begin Turn', exact: true }).click();
      await page.getByRole('button', { name: 'blue goes first', exact: true }).click();
      await page.getByRole('button', { name: 'Activate Alpha Squad' }).click();
      await expect(page.getByLabel('Alpha Squad activation')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  });
}

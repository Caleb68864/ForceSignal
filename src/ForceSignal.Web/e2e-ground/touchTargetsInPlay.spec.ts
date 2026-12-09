// Touch targets in play, on touch screens: 44px, the size a thumb can hit (playtest m17 found most
// buttons 34-40px on tablets and phones held sideways, the arc toggles 34px and the banner's close
// 25x19).
import { expect, test, type Page } from '@playwright/test';
import { openSeededMatch } from './fullThrustSeed.ts';

const smallest = 44;

async function smallTargets(page: Page) {
  return page.evaluate((min) => [...document.querySelectorAll('button, select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=color]), summary')]
    .filter((element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && (box.height < min - 0.5 || box.width < min - 0.5);
    })
    .map((element) => `${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 30)}" ${Math.round(element.getBoundingClientRect().width)}x${Math.round(element.getBoundingClientRect().height)}`),
  smallest);
}

for (const [width, height, device] of [[390, 844, 'phone'], [844, 390, 'phone held sideways'], [820, 1180, 'tablet']] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('a Full Thrust match in order entry has nothing too small to hit', async ({ page, request }) => {
      await openSeededMatch(page, request);
      // Orders is the first tab: its rows, the fleet table and the helm sheet are the plotting targets.
      const found = new Set(await smallTargets(page));
      await page.getByRole('button', { name: /^Plot / }).first().click();
      for (const target of await smallTargets(page)) found.add(target);
      await page.getByRole('button', { name: 'Close helm' }).click();
      // The Ships tab: the focused card's damage entry is open there (it was the card's Damage tab).
      await page.getByRole('button', { name: 'Ships', exact: true }).click();
      await expect(page.locator('article.ship-card').first()).toBeVisible();
      await expect(page.locator('.damage-grid').first()).toBeVisible();
      for (const target of await smallTargets(page)) found.add(target);
      await page.getByRole('button', { name: 'Play Map', exact: true }).click();
      for (const target of await smallTargets(page)) found.add(target);
      expect([...found]).toEqual([]);
    });

    test('the Fire tab during firing has nothing too small to hit', async ({ page, request, browser }) => {
      const { guest } = await openSeededMatch(page, request);
      const other = await browser.newContext({ viewport: { width, height }, hasTouch: true });
      const red = await other.newPage();
      await red.addInitScript((stored) => {
        if (!sessionStorage.getItem('seeded')) {
          localStorage.setItem('forcesignal.session', stored);
          sessionStorage.setItem('seeded', '1');
        }
      }, JSON.stringify({ matchId: guest.matchId, participantId: guest.participantId, participantToken: guest.participantToken, joinCode: guest.joinCode }));
      await red.goto('/');
      // Locking with ships unplotted asks first; the test accepts so every ship holds course.
      for (const device of [page, red]) {
        device.on('dialog', (dialog) => void dialog.accept());
        await device.getByRole('button', { name: /^Lock Fleet Orders/ }).click();
      }
      // Reveal and movement resolve on their own; whoever fires first sees the console.
      const shooter = await Promise.race([
        page.getByText('Your shot').first().waitFor({ timeout: 30000 }).then(() => page).catch(() => new Promise<typeof page>(() => undefined)),
        red.getByText('Your shot').first().waitFor({ timeout: 30000 }).then(() => red).catch(() => new Promise<typeof red>(() => undefined)),
      ]);
      await expect(shooter.getByRole('button', { name: 'Fire', exact: true }).first()).toBeVisible();
      expect(await smallTargets(shooter)).toEqual([]);
      await other.close();
    });
  });
}

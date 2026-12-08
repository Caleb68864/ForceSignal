// Two phones follow setup, start, reopen, and start again against the ground Playwright API pair.
import { expect, test, type Page } from '@playwright/test';
import { openSeededMatch } from './fullThrustSeed.ts';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function assertBannerActionFits(page: Page) {
  const action = page.locator('[data-testid="next-step"] .next-step-action').first();
  await expect(action).toBeVisible();
  const box = await action.boundingBox();
  if (!box) throw new Error('The sticky primary action has no bounding box');
  expect(box.y + box.height).toBeLessThanOrEqual(844);
}

async function acceptNextDialog(page: Page) {
  page.once('dialog', (dialog) => void dialog.accept());
}

test('two phones walk the setup doors', async ({ browser, request }) => {
  const hostContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();
  const { host } = await openSeededMatch(hostPage, request, { ready: false });

  await guestPage.goto('/');
  await guestPage.getByRole('button', { name: 'Join with a room code' }).click();
  await guestPage.getByLabel('Display name').fill('Red Admiral');
  await guestPage.getByLabel('Room code').fill(host.joinCode);
  await guestPage.getByRole('button', { name: 'Join Match' }).click();
  // The seeded Red seat has no device connected, so the guest is offered it back (spec 10).
  await guestPage.getByRole('button', { name: /^Red Admiral .* take this seat back$/ }).click();
  await expect(guestPage.getByLabel('What to do next').getByText('Fleet setup')).toBeVisible();
  await assertBannerActionFits(hostPage);
  await assertBannerActionFits(guestPage);

  await guestPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true }).click();
  await expect(guestPage.getByLabel('What to do next').getByRole('button', { name: 'Not ready', exact: true })).toBeVisible();
  await assertBannerActionFits(guestPage);
  await guestPage.getByLabel('What to do next').getByRole('button', { name: 'Not ready', exact: true }).click();
  await expect(guestPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  await assertBannerActionFits(guestPage);
  await guestPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true }).click();
  await hostPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true }).click();

  const hostStart = hostPage.getByLabel('What to do next').getByRole('button', { name: 'Start battle', exact: true });
  await expect(hostStart).toBeVisible();
  await expect(guestPage.getByLabel('What to do next').getByRole('button', { name: 'Start battle', exact: true })).toHaveCount(0);
  await assertBannerActionFits(hostPage);
  await assertBannerActionFits(guestPage);
  await acceptNextDialog(hostPage);
  await hostStart.click();
  await expect(hostPage.getByLabel('What to do next').getByText('Order entry', { exact: false })).toBeVisible();
  await expect(guestPage.getByLabel('What to do next').getByText('Order entry', { exact: false })).toBeVisible();
  await assertBannerActionFits(hostPage);
  await assertBannerActionFits(guestPage);

  // Back to Setup is in the game menu now, not on the page.
  await hostPage.getByRole('button', { name: 'Game menu' }).click();
  const backToSetup = hostPage.getByRole('button', { name: 'Back to Setup', exact: true });
  await expect(backToSetup).toBeVisible();
  await acceptNextDialog(hostPage);
  await backToSetup.evaluate((button: HTMLButtonElement) => button.click());
  await expect(hostPage.getByLabel('What to do next').getByText('Fleet setup', { exact: true })).toBeVisible();
  await expect(guestPage.getByLabel('What to do next').getByText('Fleet setup', { exact: true })).toBeVisible();
  await expect(hostPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  await expect(guestPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  await assertBannerActionFits(hostPage);
  await assertBannerActionFits(guestPage);

  await guestPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true }).click();
  await hostPage.getByLabel('What to do next').getByRole('button', { name: 'Ready', exact: true }).click();
  const restart = hostPage.getByLabel('What to do next').getByRole('button', { name: 'Start battle', exact: true });
  await expect(restart).toBeVisible();
  await expect(guestPage.getByLabel('What to do next').getByRole('button', { name: 'Start battle', exact: true })).toHaveCount(0);
  await assertBannerActionFits(hostPage);
  await assertBannerActionFits(guestPage);
  await acceptNextDialog(hostPage);
  await restart.click();
  await expect(hostPage.getByLabel('What to do next').getByText('Order entry', { exact: false })).toBeVisible();
  await expect(guestPage.getByLabel('What to do next').getByText('Order entry', { exact: false })).toBeVisible();
  await assertBannerActionFits(hostPage);
  await assertBannerActionFits(guestPage);

  await hostContext.close();
  await guestContext.close();
});

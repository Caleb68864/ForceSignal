import { expect, test } from '@playwright/test';
import { openEngine } from './openEngine.ts';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('test_01_stargrunt_back_fallback_reload: back closes a sheet, a bad route falls back, a reload keeps the sheet', async ({ page }) => {
  await openEngine(page, 'StarGrunt II');
  await page.getByRole('button', { name: 'Start Game' }).click();

  await page.getByRole('button', { name: 'Edit Forces' }).click();
  await expect(page).toHaveURL(/#\/setup\/forces$/);
  await expect(page.getByRole('dialog', { name: 'Forces' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/setup$/);
  await expect(page.getByRole('dialog', { name: 'Forces' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'StarGrunt game' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start a new game' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Edit Forces' }).click();
  await page.reload();
  await expect(page).toHaveURL(/#\/setup\/forces$/);
  await expect(page.getByRole('dialog', { name: 'Forces' })).toBeVisible();

  await page.evaluate(() => {
    window.location.hash = '#/setup/bogus';
  });
  await expect(page).toHaveURL(/#\/setup$/);
  await expect(page.getByRole('region', { name: 'StarGrunt game' })).toBeVisible();

  await page.evaluate(() => {
    window.location.hash = '#/setup/tables';
  });
  await expect(page).toHaveURL(/#\/setup$/);
});

test('test_02_dirtside_back_closes_tables: back closes the Die tables sheet', async ({ page }) => {
  await openEngine(page, 'Dirtside II');
  await page.getByRole('button', { name: 'Start Game' }).click();

  await page.getByRole('button', { name: 'Edit Die tables' }).click();
  await expect(page).toHaveURL(/#\/setup\/tables$/);
  await expect(page.getByRole('dialog', { name: 'Die tables' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/setup$/);
  await expect(page.getByRole('dialog', { name: 'Die tables' })).toHaveCount(0);
  await expect(page.locator('section.ground-board').getByText('Set the game up')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start a new game' })).toHaveCount(0);
});

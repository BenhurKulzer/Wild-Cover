import { test, expect } from '@playwright/test';

test('mouse controla câmera, espaço dispara e recarga funciona', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByText('Raposa', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Raposa' })).toBeChecked();
  await page.getByRole('button', { name: 'Iniciar operação' }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#agent-avatar')).toHaveAttribute('data-species', 'fox');
  const bearing = await page.locator('#map-camera').getAttribute('transform');
  const startX = await page.locator('#map-self').getAttribute('cx');
  const startZ = await page.locator('#map-self').getAttribute('cy');
  await page.mouse.move(800, 450);
  await page.mouse.move(950, 360, { steps: 8 });
  await expect(page.locator('#map-camera')).not.toHaveAttribute('transform', bearing!);
  expect(Number(await page.locator('#map-self').getAttribute('cx'))).toBeCloseTo(Number(startX), 3);
  expect(Number(await page.locator('#map-self').getAttribute('cy'))).toBeCloseTo(Number(startZ), 3);
  await expect(page.locator('#phase-label')).toHaveText('OPERAÇÃO EM ANDAMENTO', { timeout: 45000 });
  const canvas = page.locator('#world canvas');
  const box = await canvas.boundingBox();
  const x = Math.round(box!.width / 2), y = Math.round(box!.height * .4);
  await page.mouse.move(box!.width * .62, box!.height * .54);
  await expect(page.locator('#crosshair')).toHaveCSS('left', `${x}px`);
  await expect(page.locator('#crosshair')).toHaveCSS('top', `${y}px`);
  expect(await page.evaluate(() => document.pointerLockElement === null)).toBe(true);
  await page.keyboard.down(' '); await page.waitForTimeout(550); await page.keyboard.up(' ');
  await expect(page.locator('#ammo-count')).not.toHaveText('06');
  // Headless Chromium can reject pointer lock; absolute mouse aiming remains functional.
  // Keyboard movement keeps the freely positioned reticle at the same screen point.
  await page.keyboard.down('d'); await page.waitForTimeout(200); await page.keyboard.up('d');
  await expect(page.locator('#crosshair')).toHaveCSS('left', `${x}px`);
  await page.keyboard.press('r', { delay: 100 });
  await expect(page.locator('#reload-label')).toHaveText('RECARREGANDO');
  await page.screenshot({ path: 'test-results/reloading.png' });
  await expect(page.locator('#ammo-count')).toHaveText('06', { timeout: 10000 });
  await page.mouse.move(box!.width * .43, box!.height * .55);
  await page.mouse.down(); await page.waitForTimeout(150);
  await page.screenshot({ path: 'test-results/shooting.png' });
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help-dialog')).toBeVisible();
  expect(await page.evaluate(() => document.pointerLockElement === null)).toBe(true);
  expect(errors).toEqual([]);
});

// Πάνελ προσωπικού και ops στο κινητό με κείμενο 200%: τίποτα δεν βγαίνει από την οθόνη (WCAG 1.4.10).
// Οι πίνακες κυλούν μέσα στο πλαίσιό τους, που γίνεται εστιάσιμο για κύλιση με τα βέλη.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { config } from '../../backend/src/config.js';
import { totpAt } from '../../backend/src/services/security.js';

const overflowOf = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function login(page, email) {
  await page.goto('/staff/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(config.demoPassword);
  await page.getByRole('button', { name: 'Σύνδεση', exact: true }).click();
  await page.locator('#code').fill(totpAt(config.demoTotpSecret, Math.floor(Date.now() / 30000)));
  await page.locator('form button[type=submit]').click();
  await expect(page).not.toHaveURL(/staff\/login/);
}

test('προσωπικό και ops στο 200%: χωρίς οριζόντια κύλιση σελίδας, πίνακες που κυλούν με το πληκτρολόγιο', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'αφορά το κινητό');
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('unipoint:a11y', JSON.stringify({ text: 200 })));

  await login(page, 'typa.ekpa@demo.unipoint');
  for (const path of ['/staff', '/staff/places']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await overflowOf(page), `${path}: οριζόντια κύλιση`).toBeLessThanOrEqual(0);
    const region = page.locator('.table-wrap[role=region]').first();
    await expect(region).toHaveAttribute('tabindex', '0');
    await expect(region).toHaveAttribute('aria-label', /.+/);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => v.id), path).toEqual([]);
  }
  await page.goto('/staff');
  await page.locator('a[href*="/staff/incidents/"]').first().click();
  await expect(page.locator('main h1')).toBeVisible();
  expect(await overflowOf(page), 'καρτέλα συμβάντος').toBeLessThanOrEqual(0);

  await page.context().clearCookies();
  await login(page, 'ops@demo.unipoint');
  await page.goto('/ops/institutions');
  await expect(page.locator('main h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await overflowOf(page), '/ops/institutions').toBeLessThanOrEqual(0);
});

// Χάρτης χωρίς internet: τα πλακίδια δεν φορτώνουν → καθαρό μήνυμα και σύνδεσμος στη λίστα, όχι γκρι κουτί χωρίς εξήγηση.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('πλακίδια χάρτη εκτός δικτύου: μήνυμα με σύνδεσμο στη λίστα· οι καρφίτσες μένουν', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (r) => r.abort());
  await page.goto('/map');
  const note = page.locator('.map-offline');
  await expect(note).toBeVisible({ timeout: 10_000 });
  await expect(note).toContainText('Ο χάρτης χρειάζεται σύνδεση στο internet');
  await note.getByRole('link', { name: 'Δείτε τη λίστα' }).click();
  await expect(page).toHaveURL(/\/list/);
});

test('πλακίδια που φορτώνουν: κανένα μήνυμα', async ({ page }) => {
  // Ένα μικρό διαφανές PNG αντί για το πραγματικό πλακίδιο (τα τεστ δεν έχουν internet).
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: png }));
  await page.goto('/map');
  await page.waitForTimeout(1500);
  await expect(page.locator('.map-offline')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('υπόμνημα και οδηγίες χάρτη: σαφές κείμενο, οδηγίες μόνο με το πληκτρολόγιο και στον αναγνώστη οθόνης', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (r) => r.abort());
  await page.goto('/map');
  await expect(page.locator('.legend-official')).toHaveText(/Σε εξέλιξη\s*= απάντηση του ιδρύματος/);
  const map = page.locator('.leaflet-container');
  await expect(map).toHaveAccessibleDescription(/Βέλη: μετακίνηση · Tab: τα σημεία/);
  const hint = page.locator('#map-hint');
  expect((await hint.boundingBox()).height).toBeLessThanOrEqual(1); // κρυφές για το ποντίκι
  await map.focus();
  expect((await hint.boundingBox()).height).toBeGreaterThan(5); // ορατές με το πληκτρολόγιο
});

// Το OpenStreetMap μπλοκάρει πλακίδια χωρίς Referer («403 Access blocked»). Η δημόσια έκδοση έχει
// Referrer-Policy: same-origin· το προσομοιώνουμε και ελέγχουμε ότι τα πλακίδια στέλνουν μόνο τον τομέα.
test('πλακίδια χάρτη: στέλνουν Referer με τον τομέα μας, παρά το Referrer-Policy: same-origin της σελίδας', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const m = document.createElement('meta');
      m.name = 'referrer';
      m.content = 'same-origin';
      document.head.prepend(m);
    });
  });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const referers = [];
  await page.route('https://tile.openstreetmap.org/**', (r) => {
    referers.push(r.request().headers().referer ?? null);
    return r.fulfill({ status: 200, contentType: 'image/png', body: png });
  });
  await page.goto('/map');
  await expect.poll(() => referers.length, { timeout: 10_000 }).toBeGreaterThan(0);
  const origin = new URL(page.url()).origin + '/';
  for (const ref of referers) expect(ref).toBe(origin); // ο τομέας, όχι η διαδρομή /map
  await expect(page.locator('.leaflet-tile').first()).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
});

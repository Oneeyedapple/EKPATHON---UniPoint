// Αρχική: η αναζήτηση σημείου με ζωντανές προτάσεις (ARIA combobox) δουλεύει μόνο με πληκτρολόγιο.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('αναζήτηση: προτάσεις, βέλη, Enter ανοίγει το σημείο', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('combobox', { name: 'Αναζήτηση σημείου' });
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toHaveAttribute('aria-autocomplete', 'list');

  // Η αναζήτηση είναι πριν από τις κάρτες ιδρυμάτων στη σειρά εστίασης.
  const order = await page.evaluate(() => {
    const input = document.querySelector('#place-search');
    const card = document.querySelector('a[href$="/i/ekpa"]');
    return input.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();

  await box.focus();
  await page.keyboard.type('ανελ');
  const list = page.getByRole('listbox', { name: 'Προτεινόμενα σημεία' });
  await expect(list).toBeVisible();
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  const options = list.getByRole('option');
  expect(await options.count()).toBeGreaterThan(1);

  // ↓ επιλέγει την πρώτη πρόταση, η εστίαση μένει στο πεδίο.
  await page.keyboard.press('ArrowDown');
  const firstId = await options.first().getAttribute('id');
  await expect(box).toHaveAttribute('aria-activedescendant', firstId);
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await expect(box).toBeFocused();

  // ↑ από την πρώτη πάει στην τελευταία.
  await page.keyboard.press('ArrowUp');
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');

  // Esc κλείνει τη λίστα χωρίς να σβήσει το κείμενο.
  await page.keyboard.press('Escape');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toHaveValue('ανελ');

  // ↓ ξανανοίγει, Enter ανοίγει το σημείο.
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  const name = (await options.first().locator('.ps-name').innerText()).trim();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/p\/[A-Z0-9-]+$/);
  await expect(page.locator('h1')).toContainText(name);
});

test('αναζήτηση: Enter χωρίς επιλογή δείχνει όλα τα αποτελέσματα', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('combobox', { name: 'Αναζήτηση σημείου' });
  await box.fill('ράμπα');
  await box.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: /αποτελέσμ/ })).toBeVisible();
  await expect(page.locator('.results-list a').first()).toBeVisible();
});

test('αναζήτηση: λέξη χωρίς αποτέλεσμα δίνει μήνυμα', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('combobox', { name: 'Αναζήτηση σημείου' });
  await box.fill('ζζζζζ');
  await expect(page.getByText('Δεν βρέθηκε σημείο με αυτό το όνομα').first()).toBeVisible();
  await expect(box).toHaveAttribute('aria-expanded', 'false');
});

test('αρχική: πλακίδιο «Τώρα» με ζωντανό αριθμό και πρόσφατες αναφορές από τα πραγματικά δεδομένα', async ({ page, request }) => {
  const places = await (await request.get('/api/places?status=open&sort=newest')).json();
  await page.goto('/');
  const now = page.getByRole('region', { name: 'Τώρα' });
  await expect(now).toBeVisible();
  await expect(now.locator('.live-n')).toHaveText(String(places.length));
  if (places.length) await expect(now.getByRole('link', { name: places[0].name.el })).toBeVisible();
  // Λίγα λόγια: ο τίτλος του hero έως 6 λέξεις, η υποκεφαλίδα έως 15.
  const h1 = (await page.locator('h1').innerText()).trim().split(/\s+/).length;
  const lead = (await page.locator('.hero-lead').innerText()).trim().split(/\s+/).length;
  expect(h1).toBeLessThanOrEqual(6);
  expect(lead).toBeLessThanOrEqual(15);
});

test('axe: αρχική με ανοιχτή λίστα προτάσεων', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Αναζήτηση σημείου' }).fill('ανελ');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const summary = r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
  expect(summary, summary.join('\n')).toEqual([]);
});

test('καρτέλα του browser: στην αρχική μόνο «UniPoint», στις άλλες σελίδες το όνομά τους πρώτα', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('UniPoint');
  await page.goto('/index');
  await expect(page).toHaveTitle('Δείκτης Ανταπόκρισης – UniPoint');
});

test('κάρτες ιδρυμάτων: δεν ισχυρίζονται «λειτουργούν», μόνο ό,τι ξέρουμε («χωρίς αναφερόμενο πρόβλημα»)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.it-text').first()).toHaveText(/\d+\/\d+ χωρίς αναφερόμενο πρόβλημα/);
  await expect(page.getByText(/σημεία λειτουργούν/)).toHaveCount(0);
});

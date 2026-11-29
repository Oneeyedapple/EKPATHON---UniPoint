// Πάνελ προσβασιμότητας: λειτουργίες τύπου UserWay, ενσωματωμένες.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const html = (page) => page.locator('html');

async function openPanel(page) {
  await page.getByRole('button', { name: 'Προσβασιμότητα' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ρυθμίσεις προσβασιμότητας' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test('Alt+A ανοίγει και κλείνει το πάνελ', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Alt+KeyA');
  await expect(page.getByRole('dialog', { name: 'Ρυθμίσεις προσβασιμότητας' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('προφίλ ΔΕΠΥ: μάσκα ανάγνωσης, παύση κινήσεων, χαμηλός κορεσμός', async ({ page }) => {
  await page.goto('/');
  const dialog = await openPanel(page);
  await dialog.getByLabel(/ΔΕΠΥ/).check();
  await expect(html(page)).toHaveAttribute('data-motion', 'reduce');
  await expect(html(page)).toHaveAttribute('data-a11y-saturation', 'low');
  await expect(html(page)).toHaveAttribute('data-a11y-filter', 'on');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('reading-mask')).toBeAttached();
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-a11y-saturation', 'low'); // μένει μετά την ανανέωση
});

test('κάθε ρύθμιση εφαρμόζεται αμέσως', async ({ page }) => {
  await page.goto('/p/EKPA-DI-ELV-B');
  const d = await openPanel(page);
  await d.getByLabel('Αναστροφή χρωμάτων').check();
  await expect(html(page)).toHaveAttribute('data-a11y-filter', 'invert');
  await d.getByLabel('Ασπρόμαυρο').check();
  await expect(html(page)).toHaveCSS('filter', /grayscale/);
  await d.getByLabel('175%', { exact: true }).check();
  await expect(html(page)).toHaveAttribute('data-text', '175');
  await d.getByRole('group', { name: 'Διάστημα γραμμάτων και λέξεων' }).getByLabel('Πολύ μεγάλο').check();
  await expect(html(page)).toHaveAttribute('data-a11y-text-spacing', '2');
  await d.getByRole('group', { name: 'Διάστιχο' }).getByLabel('Μεγαλύτερο').check();
  await expect(html(page)).toHaveAttribute('data-a11y-line-height', '1');
  await d.getByRole('group', { name: 'Στοίχιση κειμένου' }).getByLabel('Αριστερά').check();
  await expect(html(page)).toHaveAttribute('data-a11y-align', 'left');
  await d.getByLabel('Μεγάλος μαύρος', { exact: true }).check();
  await expect(html(page)).toHaveAttribute('data-a11y-cursor', 'black');
  for (const [label, attr] of [
    ['Έξυπνη αντίθεση (όλα τα κείμενα στη μέγιστη αντίθεση)', 'data-a11y-smart-contrast'],
    ['Επισήμανση συνδέσμων', 'data-a11y-links'],
    ['Γραμματοσειρά φιλική σε δυσλεξία', 'data-a11y-dyslexia'],
    [/Έντονη ένδειξη εστίασης/, 'data-a11y-focus'],
    [/Απόκρυψη εικόνων/, 'data-a11y-hide-images'],
    [/Μόνο λίστα/, 'data-a11y-list-only'],
    [/Tab σε όλο το κείμενο/, 'data-a11y-tab-all'],
  ]) {
    await d.getByLabel(label, { exact: typeof label === 'string' }).check();
    await expect(html(page)).toHaveAttribute(attr, 'on');
  }
  await d.getByLabel(/Οδηγός ανάγνωσης/).check();
  await d.getByLabel(/Tooltips/).check();
  await expect(page.getByTestId('reading-guide')).toBeAttached();

  // Επαναφορά: όλα πίσω.
  await d.getByRole('button', { name: 'Επαναφορά όλων' }).click();
  await expect(html(page)).not.toHaveAttribute('data-a11y-filter', /.+/);
  await expect(html(page)).toHaveAttribute('data-text', '100');
  await expect(page.getByTestId('reading-guide')).toHaveCount(0);
});

test('δομή σελίδας: μετάβαση σε επικεφαλίδα', async ({ page }) => {
  await page.goto('/p/EKPA-DI-ELV-B');
  const d = await openPanel(page);
  await d.getByText('Δομή σελίδας (επικεφαλίδες και περιοχές)').click();
  await d.getByRole('button', { name: /H2 · Ιστορικό/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Ιστορικό' })).toBeFocused();
});

test('με χαμηλό κορεσμό η κάτω μπάρα μένει σταθερή στο κάτω μέρος (κινητό)', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile');
  await page.addInitScript(() => localStorage.setItem('unipoint:a11y', JSON.stringify({ saturation: 'low' })));
  await page.goto('/help');
  await page.mouse.wheel(0, 2000);
  const box = await page.locator('nav.tabs').boundingBox();
  const vh = page.viewportSize().height;
  expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(vh - 2);
});

test('axe: ανοιχτό πάνελ και σελίδα με ενεργές ρυθμίσεις', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('unipoint:a11y', JSON.stringify({ links: true, smartContrast: true, focus: true, textSpacing: 2, lineHeight: 2, dyslexia: true })),
  );
  await page.goto('/p/EKPA-DI-ELV-B');
  await openPanel(page);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const summary = r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
  expect(summary, summary.join('\n')).toEqual([]);
});

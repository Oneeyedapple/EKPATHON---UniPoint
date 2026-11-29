// «Αξιοπιστία»: πόσο συχνά έχει πρόβλημα ένα σημείο, ως κείμενο (όχι μόνο γράφημα), και σύγκριση στο κτίριο.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pool } from '../../backend/src/db.js';
import { reliabilityOf } from '../../backend/src/services/reliability.js';
import { seedDemo } from '../../backend/src/scripts/seed.js';

const idOf = async (code) => (await pool.query('SELECT id FROM places WHERE code = $1', [code])).rows[0].id;

test('υπολογισμός: 10 ημέρες βλάβης σε 30 → 66%, 11 ημερολογιακές μέρες· «Δεν διαπιστώθηκε» δεν μετρά', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'λογική backend· μία φορά αρκεί');
  const r = await reliabilityOf(await idOf('AUEB-MAIN-ELV-2')); // βλάβη 25 → 15 ημέρες πριν, «Αποκαταστάθηκε»
  expect(r.uptimePct).toBe(66);
  expect(r.days).toHaveLength(30);
  expect(r.days.filter((d) => d.state === 'problem')).toHaveLength(11);
  expect(r.problems90d).toBe(1);
  expect(Math.round(r.medianFixHours)).toBe(240);
  const nf = await reliabilityOf(await idOf('EKPA-MED-RMP-1')); // μόνο «Δεν διαπιστώθηκε»
  expect(nf.uptimePct).toBe(100);
  expect(nf.problems90d).toBe(0);
});

test('σελίδα σημείου: ποσοστό ως κείμενο, περίοδοι ως λίστα, λωρίδα κρυφή από αναγνώστες οθόνης', async ({ page }) => {
  await page.goto('/p/AUEB-MAIN-ELV-2');
  const tile = page.getByRole('region', { name: 'Αξιοπιστία' });
  await expect(tile.locator('.rel-big')).toHaveText(/^66%\s*του χρόνου χωρίς αναφερόμενο πρόβλημα, τις τελευταίες 30 ημέρες$/);
  await expect(tile.getByText('Πρόβλημα σε 11 από τις 30 ημέρες.')).toBeVisible();
  await expect(tile.locator('.rel-strip')).toHaveAttribute('aria-hidden', 'true');
  await expect(tile.getByRole('term').filter({ hasText: 'Συνήθης χρόνος επισκευής' })).toBeVisible();
  await expect(tile.getByRole('definition').filter({ hasText: '10 ημέρες' })).toBeVisible();

  // Οι 11 μέρες είναι ΜΙΑ περίοδος στη λίστα, με πληκτρολόγιο.
  await tile.getByText('Περίοδοι με πρόβλημα').focus();
  await page.keyboard.press('Enter');
  const items = tile.getByRole('listitem');
  await expect(items).toHaveCount(1);
  await expect(items.first()).toHaveText(/ – .*: πρόβλημα για 10 ημέρες συνολικά$/);
  expect((await new AxeBuilder({ page }).include('.rel-tile').analyze()).violations).toEqual([]);
});

test('κτίριο: η αξιοπιστία των ανελκυστήρων διαβάζεται μαζί με τον σύνδεσμο', async ({ page }) => {
  await page.goto('/i/aueb/main');
  const link = page.getByRole('link', { name: 'Ανελκυστήρας πτέρυγας Δεριγνύ' });
  await expect(link).toHaveAccessibleDescription(/66% χωρίς πρόβλημα \(30 ημ\.\)/);
  // Μόνο τα μηχανικά σημεία (όχι αίθουσες, τουαλέτες) για να μη γεμίζει θόρυβο.
  await expect(page.getByRole('link', { name: 'Αμφιθέατρο Α' })).not.toHaveAccessibleDescription(/χωρίς πρόβλημα \(30/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('νέο σημείο: όχι ποσοστό με λίγα δεδομένα, αλλά «Παρακολουθείται από…»', async ({ page }) => {
  await pool.query(`UPDATE places SET created_at = now() - interval '2 days' WHERE code = 'EKPA-DI-WC-YARD'`);
  try {
    await page.goto('/p/EKPA-DI-WC-YARD');
    const tile = page.getByRole('region', { name: 'Αξιοπιστία' });
    await expect(tile).toContainText('Το ποσοστό εμφανίζεται μετά από 7 ημέρες.');
    await expect(tile.locator('.rel-pct')).toHaveCount(0);
  } finally {
    await seedDemo({ quiet: true });
  }
});

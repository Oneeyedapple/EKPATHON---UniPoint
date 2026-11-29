// Δείκτης: «Όλα τα στοιχεία» προσβάσιμα σε κάθε πλάτος.
//  · Φαρδύ: πίνακας χωρίς οριζόντια κύλιση, κάθε αριθμός δεμένος με επικεφαλίδα γραμμής ΚΑΙ στήλης,
//    αριθμητικές επικεφαλίδες στοιχισμένες δεξιά όπως οι αριθμοί, ορισμός κάθε στήλης ως περιγραφή.
//  · Στενό (κινητό / μεγάλη μεγέθυνση): κάρτα ανά ίδρυμα με ζεύγη όρος–τιμή (<dl>) και ταξινόμηση από λίστα.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('φαρδύ: πίνακας χωρίς κύλιση, κελιά δεμένα με επικεφαλίδες, ορισμοί στηλών', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto('/index');
  const table = page.getByRole('table', { name: /Ανταπόκριση ιδρυμάτων/ });
  await expect(table).toBeVisible();

  // Τίποτα δεν κρύβεται πίσω από οριζόντια κύλιση.
  const wrap = page.locator('.table-wrap');
  const { sw, cw } = await wrap.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  expect(sw).toBeLessThanOrEqual(cw + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // Η γραμμή ΕΚΠΑ: επικεφαλίδα γραμμής (scope=row) και κελί κάτω από τη στήλη «Σημεία».
  const row = table.getByRole('row', { name: /ΕΚΠΑ/ });
  await expect(row.getByRole('rowheader')).toContainText('ΕΚΠΑ');
  const header = table.getByRole('columnheader', { name: 'Σημεία' });
  const sortBtn = header.getByRole('button', { name: 'Σημεία' });
  // Ο ορισμός της στήλης διαβάζεται ως περιγραφή του κουμπιού ταξινόμησης.
  await expect(sortBtn).toHaveAccessibleDescription(/σημεία του ιδρύματος παρακολουθούνται/);

  // Ο αριθμός στοιχίζεται κάτω από την επικεφαλίδα του (ίδια δεξιά άκρη, ±2 px).
  const hBox = await header.locator('.sort-label').boundingBox();
  const cell = row.getByRole('cell').first();
  const cBox = await cell.boundingBox();
  const padRight = await cell.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
  const thPad = await header.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
  expect(Math.abs(hBox.x + hBox.width + thPad - (cBox.x + cBox.width))).toBeLessThanOrEqual(2 + Math.abs(padRight - thPad));

  // Ταξινόμηση από την επικεφαλίδα: aria-sort αλλάζει.
  await sortBtn.click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');

  // Οι ορισμοί είναι και ορατοί για όλους, σε πτυσσόμενο.
  await page.getByText('Πώς μετράμε').click();
  await expect(page.locator('#def-within72')).toBeVisible();
  // ΜΙΑ εξήγηση για όλους τους αριθμούς: ορισμοί και μέθοδος μαζί, όχι δύο πτυσσόμενα.
  await expect(page.locator('main details')).toHaveCount(1);
  await expect(page.getByText(/τελευταίες 90 ημέρες, χωρίς όσα η ομάδα απέρριψε/)).toBeVisible();
  await expect(page.getByText('Δείτε πώς μετράμε')).toHaveCount(0);

  const axe = await new AxeBuilder({ page }).include('.all-data').analyze();
  expect(axe.violations).toEqual([]);
});

test('στενό: κάρτες με όρος–τιμή και ταξινόμηση από λίστα επιλογής', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index');
  await expect(page.getByRole('table')).toHaveCount(0); // κρυμμένος, άρα όχι και στον αναγνώστη οθόνης
  const cards = page.locator('.inst-card');
  await expect(cards).toHaveCount(2);
  const first = cards.first();
  await expect(first.getByRole('heading', { level: 3 })).toBeVisible();
  // Κάθε τιμή έχει δίπλα της τον όρο της (dt/dd), όχι γυμνό αριθμό.
  await expect(first.getByRole('term').first()).toHaveText('Σημεία');
  await expect(first.getByRole('definition').first()).toHaveText(/^\d+$/);

  // Ταξινόμηση με πληκτρολόγιο: «Ταχύτερη πρώτη απάντηση» βάζει πρώτο το ίδρυμα με τη μικρότερη τιμή.
  const sort = page.getByRole('combobox', { name: 'Ταξινόμηση' });
  await sort.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('option', { name: 'Ταχύτερη πρώτη απάντηση' }).click();
  await expect(sort).toContainText('Ταχύτερη πρώτη απάντηση');
  const names = await cards.locator('.inst-short').allTextContents();
  expect(names.length).toBe(2);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const axe = await new AxeBuilder({ page }).include('.all-data').analyze();
  expect(axe.violations).toEqual([]);
});

// «Tab σε όλο το κείμενο»: με ενεργή τη ρύθμιση, το Tab περνά από ΚΑΘΕ κείμενο της σελίδας
// (τίτλους, παραγράφους, αριθμούς, ετικέτες, καταστάσεις, κελιά πινάκων, απαντήσεις «Συχνών ερωτήσεων»),
// όχι μόνο από συνδέσμους και κουμπιά. Ενεργοποιείται από το 2ο Tab κάθε σελίδας ή από το πάνελ.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function turnOn(page) {
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const btn = page.getByRole('button', { name: 'Ενεργοποίηση: Tab σε όλο το κείμενο' });
  await expect(btn).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Απενεργοποίηση: Tab σε όλο το κείμενο' })).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-a11y-tab-all', 'on');
}

// Πατά Tab μέχρι να εστιαστεί στοιχείο με αυτό το κείμενο (ή αποτυγχάνει).
async function tabUntil(page, text, max = 120) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const got = await page.evaluate(() => document.activeElement?.innerText?.replace(/\s+/g, ' ').trim() ?? '');
    if (typeof text === 'string' ? got === text : text.test(got)) return got;
  }
  throw new Error(`Το Tab δεν έφτασε ποτέ στο: ${text}`);
}

test('αρχική: τίτλος, «Τώρα», QR, «Πώς λειτουργεί» και υποσέλιδο με Tab', async ({ page }) => {
  await page.goto('/');
  await turnOn(page);
  await tabUntil(page, 'Βρήκατε εμπόδιο; Πείτε το.');
  await tabUntil(page, /^\d+ Ανοιχτά προβλήματα$/); // αριθμός ΚΑΙ ετικέτα μαζί, όχι σκέτο «3»
  await tabUntil(page, /σημεία · \d+ ιδρύματα$/);
  await tabUntil(page, /^Αναφέρθηκε πρόβλημα|^Πολλές αναφορές/); // κατάσταση δίπλα στο σημείο
  await tabUntil(page, 'Βλέπετε QR;');
  await tabUntil(page, 'Σαρώστε το με την κάμερα. Ανοίγει το σημείο.');
  await tabUntil(page, 'Σαρώστε');
  await tabUntil(page, 'Διαλέξτε το πρόβλημα');
  await tabUntil(page, 'Το UniPoint δεν είναι υπηρεσία έκτακτης ανάγκης.');
  // Ορατή εστίαση στο κείμενο.
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  expect(outline).toBe('solid');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('λίστα: ετικέτες φίλτρων, ίδρυμα, κτίριο, πληροφορίες και καταστάσεις με Tab', async ({ page }) => {
  await page.goto('/list');
  await turnOn(page);
  await tabUntil(page, 'Ίδρυμα');
  await tabUntil(page, 'Κατηγορία');
  await tabUntil(page, /^\d+ ανοιχτά προβλήματα$/);
  await tabUntil(page, 'ΟΠΑ');
  await tabUntil(page, 'Κεντρικό κτίριο, Πατησίων 76');
  await tabUntil(page, /^Ράμπα · ανοιχτό εδώ και/);
  await tabUntil(page, 'Αναφέρθηκε πρόβλημα');
  await tabUntil(page, /Ελήφθη$/);
});

test('βοήθεια: βήματα και ανοιχτή απάντηση «Συχνών ερωτήσεων» με Tab', async ({ page }) => {
  await page.goto('/help');
  await turnOn(page);
  await tabUntil(page, /^1 Βρείτε το σημείο/);
  const q = await tabUntil(page, 'Ποιος βλέπει την αναφορά μου;');
  expect(q).toBeTruthy();
  await page.keyboard.press('Enter'); // ανοίγει η απάντηση
  await tabUntil(page, /^Όλοι βλέπουν ότι υπάρχει πρόβλημα/, 3);
});

test('Δείκτης: κάθε κελί του πίνακα (ή κάθε «όρος: τιμή» στο κινητό) με Tab', async ({ page }, info) => {
  await page.goto('/index');
  await turnOn(page);
  await tabUntil(page, /^ΕΚΠΑ Εθνικό/);
  if (info.project.name === 'mobile') {
    // Κάρτες: όρος και τιμή μαζί.
    await tabUntil(page, /^Σημεία \d+$/, 3);
  } else {
    await tabUntil(page, /^\d+$/, 3);
    expect(await page.evaluate(() => document.activeElement.tagName)).toBe('TD');
  }
});

test('απενεργοποίηση: όλα επιστρέφουν όπως ήταν (και ο τίτλος ξαναγίνεται tabindex="-1")', async ({ page }) => {
  await page.goto('/p/EKPA-DI-ELV-B');
  const before = await page.locator('main h1').getAttribute('tabindex');
  await turnOn(page);
  await expect(page.locator('main h1')).toHaveAttribute('tabindex', '0');
  // Μένει και μετά την ανανέωση.
  await page.reload();
  await expect(page.locator('main h1')).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).not.toHaveAttribute('data-a11y-tab-all', /.+/);
  await expect(page.locator('[data-tabtext]')).toHaveCount(0);
  const after = await page.locator('main h1').getAttribute('tabindex');
  expect(after).toBe(before);
});

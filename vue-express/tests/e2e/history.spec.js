// Ιστορικό σημείου: όλη η πορεία του προβλήματος από την πρώτη αναφορά, χωρίς επαναλήψεις.
import { test, expect } from '@playwright/test';

test('ανοιχτό πρόβλημα: ξεκινά από την πρώτη αναφορά, οι συνεχόμενες επιβεβαιώσεις σε μία γραμμή', async ({ page }) => {
  await page.goto('/p/AUEB-MAIN-ELV-1');
  const items = page.locator('section:has(#history-title) .timeline li');
  await expect(items.first()).toContainText('Αναφέρθηκε πρόβλημα');
  await expect(items.last()).toContainText('3 επιβεβαιώσεις από άλλα άτομα');
  await expect(items.last().locator('time')).toHaveText(/\d{2}:\d{2}–\d{2}:\d{2}$/); // διάστημα ωρών
  await expect(page.getByText('Επιβεβαίωση από άλλο άτομο')).toHaveCount(1); // όχι 4 φορές η ίδια γραμμή
});

test('κλειστό πρόβλημα: «Το τελευταίο πρόβλημα», με το ποιος είπε τι («Το ίδρυμα: …»)', async ({ page }) => {
  await page.goto('/p/EKPA-DI-ELV-A');
  const sec = page.locator('section:has(#history-title)');
  await expect(sec.getByText('Το τελευταίο πρόβλημα σε αυτό το σημείο.')).toBeVisible();
  const items = sec.locator('.timeline li');
  await expect(items.first()).toContainText('Αναφέρθηκε πρόβλημα');
  await expect(items.last()).toContainText('Το ίδρυμα: «Αποκαταστάθηκε»');
});

test('κωδικός σημείου: λέει τι είναι (για αναφορά στο τηλέφωνο ή στη θυρωρία)', async ({ page }) => {
  await page.goto('/p/AUEB-MAIN-ELV-1');
  await expect(page.locator('.place-code')).toHaveText('Κωδικός σημείου: AUEB-MAIN-ELV-1');
});

test('επίσημες καταστάσεις σε απλή γλώσσα για το κοινό: όχι «Ελήφθη» ή «Το είδαμε»', async ({ page }) => {
  await page.goto('/list');
  await expect(page.getByText('Στάλθηκε στο ίδρυμα').first()).toBeVisible();
  await expect(page.locator('main').getByText('Ελήφθη', { exact: true })).toHaveCount(0);
  // Σελίδα σημείου: όχι διπλό «Στάλθηκε» (ετικέτα + γραμμή με ώρα).
  await page.goto('/p/AUEB-MAIN-ELV-1');
  await expect(page.locator('.status-tile').getByText(/Στάλθηκε στο ίδρυμα/)).toHaveCount(1);
  // Ιστορικό κλειστού προβλήματος: «Το ίδρυμα το είδε», όχι «Το είδαμε».
  await page.goto('/p/EKPA-DI-ELV-A');
  const sec = page.locator('section:has(#history-title)');
  await expect(sec.locator('.timeline li').filter({ hasText: /Το ίδρυμα το είδε$/ })).toHaveCount(1);
  await expect(sec.getByText(/Το είδαμε/)).toHaveCount(0);
});

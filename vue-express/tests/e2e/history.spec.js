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

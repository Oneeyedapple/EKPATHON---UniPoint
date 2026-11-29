// «Ζωντανά»: η ένδειξη λέει την αλήθεια για τη σύνδεση, και μετά από διακοπή η σελίδα ξαναφορτώνει μόνη της.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pool } from '../../backend/src/db.js';
import { seedDemo } from '../../backend/src/scripts/seed.js';

test('συνδεδεμένο: «Ζωντανά · ενημερώθηκε ΩΩ:ΛΛ» στην αρχική και στη σελίδα σημείου', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.tile-live .live-status')).toHaveText(/^Ζωντανά · ενημερώθηκε \d{2}:\d{2}$/);
  await page.goto('/p/AUEB-MAIN-ELV-1');
  await expect(page.locator('.status-tile .live-status')).toHaveText(/^Ζωντανά · ενημερώθηκε \d{2}:\d{2}$/);
  await expect(page.locator('.offline-banner')).toHaveCount(0);
});

test('διακοπή: προειδοποίηση σε όλη τη σελίδα· επαναφορά: ξαναφορτώνει μόνη της τα νέα στοιχεία', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'αλλάζει τη βάση· μία φορά αρκεί');
  test.setTimeout(45_000);
  await page.route('**/api/events', (r) => r.abort()); // ο server ζωντανών ενημερώσεων δεν απαντά
  await page.goto('/p/AUEB-MAIN-ELV-1');
  const banner = page.locator('.offline-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText(/Χωρίς σύνδεση\. Τα στοιχεία είναι από \d{2}:\d{2} και μπορεί να έχουν αλλάξει/);
  await expect(page.locator('.status-tile .live-status')).toHaveText(/^Χωρίς σύνδεση/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Όσο λείπει η σύνδεση, το ίδρυμα γράφει σημείωση.
  await pool.query(
    `UPDATE incidents SET public_note = 'Ήρθε ο τεχνικός' WHERE closed_at IS NULL AND place_id = (SELECT id FROM places WHERE code = 'AUEB-MAIN-ELV-1')`,
  );
  await page.unroute('**/api/events'); // ο browser ξαναδοκιμάζει μόνος του (σε 5″)
  await expect(page.locator('.status-tile .live-status')).toHaveText(/^Ζωντανά/, { timeout: 15_000 });
  await expect(banner).toHaveCount(0);
  await expect(page.getByText('Ήρθε ο τεχνικός')).toBeVisible(); // ξαναφορτώθηκε χωρίς ανανέωση σελίδας
  await seedDemo({ quiet: true });
});

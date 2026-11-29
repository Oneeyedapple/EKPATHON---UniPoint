// Ολόκληρη αναφορά ΜΟΝΟ με πληκτρολόγιο (Tab, Space, Enter), με ορατή εστίαση σε κάθε βήμα.
import { test, expect } from '@playwright/test';

// Πατά Tab μέχρι να εστιαστεί στοιχείο με αυτό το όνομα (ή κείμενο).
async function tabTo(page, name, max = 80) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const label = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return '';
      const id = el.getAttribute('id');
      const lab = id ? document.querySelector(`label[for="${id}"]`)?.innerText : '';
      return (el.getAttribute('aria-label') || el.closest('label')?.innerText || lab || el.innerText || el.value || '').trim();
    });
    if (label.includes(name)) {
      // Ορατή εστίαση: υπάρχει outline.
      const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      expect(outline, `ορατή εστίαση στο «${name}»`).not.toBe('none');
      return;
    }
  }
  throw new Error(`Δεν βρέθηκε με Tab: ${name}`);
}

test.describe.configure({ mode: 'serial' });

test('αναφορά με πληκτρολόγιο: σημείο → κατηγορία → αποστολή → επιβεβαίωση', async ({ page }, info) => {
  const code = info.project.name === 'mobile' ? 'EKPA-DI-WC-1' : 'EKPA-MED-ELV-1';
  await page.goto(`/p/${code}`);
  await expect(page.locator('h1')).toBeVisible();

  // Πρώτο στοιχείο εστίασης: «Μετάβαση στο περιεχόμενο», μετά «Απενεργοποίηση: Tab σε όλο το κείμενο» (ενεργό από την αρχή), μετά «Προσβασιμότητα».
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Μετάβαση στο περιεχόμενο');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Απενεργοποίηση: Tab σε όλο το κείμενο');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toContainText('Προσβασιμότητα');

  await tabTo(page, 'Δήλωση προβλήματος');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/p/${code}/report/category`));
  await expect(page.locator('h1')).toHaveText('Ποιο είναι το πρόβλημα;');
  await expect(page.locator('h1')).toBeFocused(); // η εστίαση πηγαίνει στην ερώτηση

  // «Συνέχεια» χωρίς επιλογή → μήνυμα λάθους.
  await tabTo(page, 'Συνέχεια');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Επιλέξτε τι πρόβλημα υπάρχει για να συνεχίσετε.').first()).toBeVisible();

  // Επιλογή με Space στην πρώτη (προτεινόμενη) κατηγορία.
  await page.locator('#field-category').focus();
  await page.keyboard.press('Space');
  await tabTo(page, 'Συνέχεια');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/p/${code}/report/details`));

  // Το honeypot δεν δέχεται εστίαση.
  await tabTo(page, 'Παράλειψη και αποστολή');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(new RegExp(`/p/${code}/report/done`));
  await expect(page.locator('h1')).toHaveText('Η αναφορά καταχωρίστηκε');
  await expect(page.locator('[role="status"]').filter({ hasText: 'Ευχαριστούμε' }).first()).toBeVisible();
  // Αμέσως μετά την αναφορά: «Ειδοποιήσεις» ανοιχτές, προεπιλογή «Μέχρι να λειτουργήσει ξανά».
  const follow = page.getByRole('region', { name: 'Ειδοποιήσεις' });
  await expect(follow.getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(follow.getByRole('radio', { name: /Μέχρι να λειτουργήσει ξανά/ })).toBeChecked();

  // Το σημείο γίνεται πορτοκαλί, και η ίδια συσκευή δεν μετρά ξανά.
  await tabTo(page, 'Δείτε το σημείο');
  await page.keyboard.press('Enter');
  await expect(page.locator('.status-card .badge')).toContainText('Αναφέρθηκε πρόβλημα');
  await expect(page.getByText('Έχετε ήδη αναφέρει αυτό το πρόβλημα. Ευχαριστούμε!')).toBeVisible();
});

test('το «Πίσω» του browser δουλεύει σε κάθε βήμα', async ({ page }) => {
  await page.goto('/p/AUEB-MAIN-WC-2');
  await page.getByRole('link', { name: 'Δήλωση προβλήματος' }).click();
  await page.getByLabel(/Τουαλέτα/).check();
  await page.getByRole('button', { name: 'Συνέχεια' }).click();
  await expect(page).toHaveURL(/report\/details/);
  await page.goBack();
  await expect(page).toHaveURL(/report\/category/);
  await expect(page.getByLabel(/Τουαλέτα/)).toBeChecked(); // η επιλογή δεν χάθηκε
});

test('ζωντανή ενημέρωση: αναφορά σε μία καρτέλα αλλάζει τη Λίστα σε άλλη χωρίς ανανέωση', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'μία φορά αρκεί');
  const viewer = await (await browser.newContext()).newPage();
  await viewer.goto('/list');
  await expect(viewer.locator('h1')).toHaveText('Λίστα ανοιχτών προβλημάτων');
  await expect(viewer.getByRole('link', { name: 'Αμφιθέατρο Α' })).toHaveCount(0);

  const reporter = await (await browser.newContext()).newPage();
  await reporter.goto('/p/AUEB-MAIN-RM-A/report/category');
  await reporter.getByLabel(/Αίθουσα/).check();
  await reporter.getByRole('button', { name: 'Συνέχεια' }).click();
  await reporter.getByRole('button', { name: 'Παράλειψη και αποστολή' }).click();
  await expect(reporter).toHaveURL(/report\/done/);

  await expect(viewer.getByRole('link', { name: 'Αμφιθέατρο Α' })).toBeVisible({ timeout: 10_000 });
});

test('αγγλικά κάτω από το /en με σωστό lang', async ({ page }) => {
  await page.goto('/en/p/EKPA-DI-ELV-B');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('Wing B elevator');
  await expect(page.getByRole('link', { name: 'Did you run into it too?' })).toBeVisible();
});

test('πάνελ προσβασιμότητας: εφαρμόζεται αμέσως και μένει μετά την ανανέωση', async ({ page }) => {
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Προσβασιμότητα' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Ρυθμίσεις προσβασιμότητας' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('#a11y-title')).toBeFocused();
  await dialog.getByLabel('Υψηλή αντίθεση').check();
  await dialog.getByLabel('150%', { exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast');
  await expect(page.locator('html')).toHaveAttribute('data-text', '150');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused(); // η εστίαση επιστρέφει στο κουμπί
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast');
});

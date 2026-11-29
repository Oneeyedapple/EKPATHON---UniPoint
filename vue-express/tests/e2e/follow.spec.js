// «Ακολουθήστε ένα σημείο»: από τη σελίδα σημείου ως το email επιβεβαίωσης και τη διακοπή, μόνο με πληκτρολόγιο.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pool } from '../../backend/src/db.js';
import { processFollowAlerts } from '../../backend/src/services/follows.js';
import { seedDemo } from '../../backend/src/scripts/seed.js';

// Ο pool της βάσης είναι κοινός για όλα τα αρχεία του worker: ΔΕΝ τον κλείνουμε εδώ.

const CODE = 'AUEB-MAIN-ELV-1'; // έχει ανοιχτό πρόβλημα στα δεδομένα επίδειξης

async function lastConfirmLink(email) {
  const { rows } = await pool.query(
    `SELECT text FROM outbound_emails WHERE kind = 'follow_confirm' AND to_email = $1 ORDER BY id DESC LIMIT 1`,
    [email],
  );
  return rows[0]?.text.match(/\/f\/(\S+)/)?.[1];
}

test('email: φόρμα με πληκτρολόγιο, λάθος με εστίαση, επιβεβαίωση και διακοπή', async ({ page }, info) => {
  const email = `fan-${info.project.name}-${Date.now()}@example.gr`;
  await page.goto(`/p/${CODE}`);
  const region = page.getByRole('region', { name: 'Ειδοποιήσεις' });
  const toggle = region.getByRole('button', { name: 'Ειδοποιήστε με' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(region.getByRole('textbox', { name: 'Email' })).toBeHidden();

  // Άνοιγμα: η εστίαση μπαίνει στην πρώτη επιλογή.
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(region.getByRole('radio', { name: 'Στο email μου' })).toBeFocused();
  await expect(region.getByRole('radio', { name: /Μέχρι να λειτουργήσει ξανά/ })).toBeChecked();

  // Αποστολή χωρίς email: μήνυμα δίπλα στο πεδίο, εστίαση στο πεδίο, aria-invalid.
  await region.getByRole('button', { name: 'Ενεργοποίηση' }).click();
  const box = region.getByRole('textbox', { name: 'Email' });
  await expect(box).toBeFocused();
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await expect(box).toHaveAccessibleDescription(/Μόνο γι' αυτές τις ειδοποιήσεις.*Γράψτε το email σας/);

  await page.keyboard.type(email);
  await page.keyboard.press('Enter');
  await expect(region.locator('.follow-result-h')).toBeFocused();
  await expect(region.locator('.follow-result')).toContainText(email);
  // Το πλήρες μήνυμα ανακοινώνεται μία φορά από την κοινή περιοχή ανακοινώσεων.
  await expect(page.locator('[aria-live="polite"]')).toContainText(`Σχεδόν έτοιμο. Στείλαμε email στο ${email}`);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  // Σύνδεσμος από το email: το άνοιγμα ΔΕΝ επιβεβαιώνει, μόνο το κουμπί.
  const token = await lastConfirmLink(email);
  expect(token).toBeTruthy();
  await page.goto(`/f/${token}`);
  await expect(page.locator('h1')).toHaveText('Επιβεβαίωση ειδοποιήσεων');
  await expect(page.getByText(/^f•••@example\.gr$/)).toBeVisible();
  const { rows: before } = await pool.query('SELECT confirmed_at FROM place_follows WHERE lower(email) = $1', [email]);
  expect(before[0].confirmed_at).toBeNull();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Ναι, θέλω ειδοποιήσεις' }).click();
  await expect(page.locator('h1')).toHaveText('Οι ειδοποιήσεις σας');
  await expect(page.locator('h1')).toBeFocused();
  await expect(page.locator('[aria-live="polite"]')).toHaveText('Έτοιμο. Οι ειδοποιήσεις ξεκίνησαν.');
  await expect(page.locator('.confirmed-line')).toBeVisible();

  // Διακοπή: η εγγραφή σβήνεται και ο σύνδεσμος δεν ισχύει πια.
  await page.getByRole('button', { name: 'Διακοπή ειδοποιήσεων' }).click();
  await expect(page.locator('h1')).toHaveText('Οι ειδοποιήσεις σταμάτησαν');
  const { rows: after } = await pool.query('SELECT 1 FROM place_follows WHERE lower(email) = $1', [email]);
  expect(after.length).toBe(0);
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Δεν υπάρχουν ενεργές ειδοποιήσεις');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('συσκευή (push): άδεια μόνο μετά το πάτημα, «ενεργές» με Διακοπή', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  // Υπηρεσία push του browser: ψεύτικη (χωρίς δίκτυο στα τεστ). Η κρυπτογράφηση ελέγχεται στα unit tests.
  await page.addInitScript(() => {
    const fake = {
      endpoint: 'https://push.example.test/sub/abc123',
      toJSON() {
        return { endpoint: this.endpoint, keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } };
      },
    };
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async () => fake;
    window.__permAsked = 0;
    const orig = Notification.requestPermission.bind(Notification);
    Notification.requestPermission = async () => {
      window.__permAsked++;
      return orig();
    };
  });
  await page.goto('/p/EKPA-DI-ELV-A');
  expect(await page.evaluate(() => window.__permAsked)).toBe(0); // ποτέ στο φόρτωμα
  const region = page.getByRole('region', { name: 'Ειδοποιήσεις' });
  await region.getByRole('button', { name: 'Ειδοποιήστε με' }).click();
  await region.getByRole('radio', { name: /Σε αυτή τη συσκευή/ }).check();
  await expect(region.getByRole('textbox', { name: 'Email' })).toBeHidden();
  await region.getByRole('button', { name: 'Ενεργοποίηση' }).click();
  await expect(region.locator('.follow-result-h')).toHaveText(/Οι ειδοποιήσεις είναι ενεργές/);
  await expect(region.locator('.follow-result-h')).toBeFocused();
  expect(await page.evaluate(() => window.__permAsked)).toBe(1);
  const { rows } = await pool.query(`SELECT confirmed_at FROM place_follows WHERE push_endpoint = 'https://push.example.test/sub/abc123'`);
  expect(rows[0].confirmed_at).not.toBeNull();

  // Μετά από ανανέωση η σελίδα θυμάται ότι ακολουθείτε, με «Διακοπή».
  await page.reload();
  await expect(region.getByText('Θα λάβετε ειδοποίηση σε αυτή τη συσκευή')).toBeVisible();
  await region.getByRole('button', { name: 'Διακοπή' }).click();
  await expect(region.getByRole('button', { name: 'Ειδοποιήστε με' })).toBeFocused();
  const { rows: gone } = await pool.query(`SELECT 1 FROM place_follows WHERE push_endpoint = 'https://push.example.test/sub/abc123'`);
  expect(gone.length).toBe(0);
});

test('ειδοποιήσεις: αλλαγές του ιδρύματος → ένα email ανά αλλαγή, «μέχρι να λειτουργήσει» σταματά μόνο του', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'λογική backend· μία φορά αρκεί');
  const email = `until-${Date.now()}@example.gr`;
  const { rows: pl } = await pool.query(
    `SELECT p.id AS place_id, i.id AS incident_id FROM places p JOIN incidents i ON i.place_id = p.id AND i.closed_at IS NULL WHERE p.code = $1`,
    [CODE],
  );
  const { place_id: placeId, incident_id: incId } = pl[0];
  await pool.query(
    `INSERT INTO place_follows (place_id, channel, mode, email, lang, device_hash, confirmed_at) VALUES ($1, 'email', 'until_fixed', $2, 'el', 'test', now())`,
    [placeId, email],
  );
  const sent = async () =>
    (await pool.query(`SELECT subject, text FROM outbound_emails WHERE kind = 'follow' AND to_email = $1 ORDER BY id`, [email])).rows;

  // Δύο γρήγορες αλλαγές συγχωνεύονται σε ΜΙΑ ειδοποίηση με την πιο πρόσφατη κατάσταση.
  await pool.query(`UPDATE incidents SET official_status = 'seen' WHERE id = $1`, [incId]);
  await pool.query(`UPDATE incidents SET official_status = 'in_progress', public_note = 'Ήρθε ο τεχνικός' WHERE id = $1`, [incId]);
  await processFollowAlerts({ coalesceSeconds: 0 });
  let mails = await sent();
  expect(mails.map((m) => m.subject)).toEqual(['Ανελκυστήρας κεντρικού κτιρίου: η επισκευή ξεκίνησε']);
  expect(mails[0].text).toContain('Σημείωση του ιδρύματος: Ήρθε ο τεχνικός');
  expect(mails[0].text).toMatch(/Διακοπή ειδοποιήσεων: \S+\/f\//);

  await pool.query(`UPDATE incidents SET closed_at = now(), closed_reason = 'resolved', official_status = 'resolved', resolved_at = now() WHERE id = $1`, [incId]);
  await processFollowAlerts({ coalesceSeconds: 0 });
  mails = await sent();
  expect(mails.at(-1).subject).toBe('Λειτουργεί ξανά: Ανελκυστήρας κεντρικού κτιρίου');
  expect(mails.at(-1).text).toContain('Αυτή είναι η τελευταία ειδοποίηση');
  const { rows: left } = await pool.query('SELECT 1 FROM place_follows WHERE email = $1', [email]);
  expect(left.length).toBe(0);
  await seedDemo({ quiet: true }); // τα επόμενα τεστ βλέπουν τα αρχικά δεδομένα
});

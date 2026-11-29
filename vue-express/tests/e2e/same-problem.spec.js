// «Ίδιο πρόβλημα;»: νέα αναφορά σε σημείο που μόλις διορθώθηκε δεν ανοίγει δεύτερο συμβάν χωρίς ερώτηση.
// «Χάλασε ξανά» → ξανανοίγει η ίδια αναφορά (μετρά στα «Επανανοίγματα»)· «Άλλο πρόβλημα» → νέα αναφορά.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pool } from '../../backend/src/db.js';
import { seedDemo } from '../../backend/src/scripts/seed.js';

const CODE = 'AUEB-MAIN-WC-2';
const API = (process.env.BASE_URL || 'http://localhost:5173') + '/api';

// Το σημείο: χωρίς ανοιχτό συμβάν, με ένα που το ίδρυμα δήλωσε «Αποκαταστάθηκε» πριν από 2 ώρες.
async function recentlyFixed() {
  await pool.query(`DELETE FROM incidents WHERE place_id = (SELECT id FROM places WHERE code = $1)`, [CODE]);
  const { rows } = await pool.query(
    `INSERT INTO incidents (place_id, institution_id, category, official_status, opened_at, first_report_at, last_report_at,
                            closed_at, closed_reason, resolved_at)
     SELECT p.id, b.institution_id, 'toilet', 'resolved', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day',
            now() - interval '2 hours', 'resolved', now() - interval '2 hours'
     FROM places p JOIN buildings b ON b.id = p.building_id WHERE p.code = $1 RETURNING id`,
    [CODE],
  );
  return rows[0].id;
}
const incidentsOf = async () =>
  (await pool.query(`SELECT id, closed_at, reopen_count FROM incidents WHERE place_id = (SELECT id FROM places WHERE code = $1) ORDER BY opened_at`, [CODE])).rows;
const report = (body) =>
  fetch(`${API}/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'unipoint' },
    body: JSON.stringify({ placeCode: CODE, idempotencyKey: crypto.randomUUID(), ...body }),
  });

test.describe.configure({ mode: 'serial' });
test.afterAll(async () => {
  await seedDemo({ quiet: true }); // ο pool μένει ανοιχτός: είναι κοινός για όλα τα αρχεία του worker
});

test('API: νέα αναφορά → 409 «Ίδιο πρόβλημα;»· «όχι» → νέο συμβάν· «χάλασε ξανά» → ίδιο συμβάν', async ({}, info) => {
  test.skip(info.project.name !== 'desktop', 'λογική backend· μία φορά αρκεί');
  const fixedId = await recentlyFixed();
  const r1 = await report({ kind: 'new', category: 'toilet' });
  expect(r1.status).toBe(409);
  const b1 = await r1.json();
  expect(b1.error).toBe('errors.sameProblem');
  expect(b1.sameAs).toMatchObject({ category: 'toilet', status: 'resolved' });
  expect((await incidentsOf()).length).toBe(1); // τίποτα δεν γράφτηκε

  const r2 = await report({ kind: 'still_broken', category: 'toilet', details: [], text: '' });
  expect((await r2.json()).status).toBe('reopened');
  const after = await incidentsOf();
  expect(after.length).toBe(1);
  expect(after[0].id).toBe(fixedId);
  expect(after[0].closed_at).toBeNull();
  expect(after[0].reopen_count).toBe(1);

  await recentlyFixed();
  const r3 = await report({ kind: 'new', category: 'toilet', sameProblem: 'no' });
  expect((await r3.json()).status).toBe('created');
  expect((await incidentsOf()).length).toBe(2);
});

test('σελίδα σημείου και βήμα 1: «Χάλασε ξανά;» με τρεις σαφείς επιλογές· «Άλλο πρόβλημα» δεν ξαναρωτά', async ({ page }) => {
  await recentlyFixed();
  await page.goto(`/p/${CODE}`);
  await expect(page.getByRole('button', { name: 'Ακόμη δεν λειτουργεί' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Είναι άλλο πρόβλημα' })).toBeVisible();

  await page.goto(`/p/${CODE}/report`);
  await expect(page.locator('h1')).toHaveText('Διορθώθηκε πρόσφατα. Χάλασε ξανά;');
  await expect(page.getByText('«Τουαλέτα»: το ίδρυμα δήλωσε «Αποκαταστάθηκε»')).toBeVisible();
  const yes = page.getByRole('button', { name: 'Ναι, χάλασε ξανά το ίδιο' });
  await expect(yes).toHaveAccessibleDescription(/ξανανοίγει η ίδια αναφορά/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // «Όχι, είναι άλλο πρόβλημα» → κατηγορία → λεπτομέρειες → αποστολή: νέα αναφορά, χωρίς δεύτερη ερώτηση.
  await page.getByRole('button', { name: 'Όχι, είναι άλλο πρόβλημα' }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${CODE}/report/category`));
  await page.locator('#field-category').check();
  await page.getByRole('button', { name: 'Συνέχεια' }).click();
  await page.getByRole('button', { name: 'Παράλειψη και αποστολή' }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${CODE}/report/done`));
  await expect(page.locator('.done-msg')).toContainText('Η αναφορά καταχωρίστηκε');
});

test('φόρμα: αν διορθώθηκε στο μεταξύ, ρωτά στο τέλος, με εστίαση στην ερώτηση· «Χάλασε ξανά» ξανανοίγει', async ({ page }) => {
  await pool.query(`DELETE FROM incidents WHERE place_id = (SELECT id FROM places WHERE code = $1)`, [CODE]);
  await page.goto(`/p/${CODE}/report/category`); // χωρίς πρόσφατη διόρθωση όταν άνοιξε η φόρμα
  await page.locator('#field-category').check();
  await page.getByRole('button', { name: 'Συνέχεια' }).click();
  await page.getByLabel(/Περιγραφή|Γράψτε/).first().fill('Η πόρτα δεν κλείνει.');
  const fixedId = await recentlyFixed(); // το ίδρυμα το «διόρθωσε» όσο έγραφε

  await page.getByRole('button', { name: 'Αποστολή', exact: true }).click();
  const q = page.getByRole('heading', { name: 'Μήπως είναι το ίδιο πρόβλημα;' });
  await expect(q).toBeFocused();
  await expect(page.getByText('Οι επιλογές και το κείμενό σας κρατιούνται')).toBeVisible();
  await expect(page.locator('#field-text')).toHaveValue('Η πόρτα δεν κλείνει.');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Ναι, χάλασε ξανά το ίδιο' }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${CODE}/report/done`));
  await expect(page.locator('.done-msg')).toContainText('ξανάνοιξε');
  const rows = await incidentsOf();
  expect(rows.length).toBe(1);
  expect(rows[0].id).toBe(fixedId);
  expect(rows[0].reopen_count).toBe(1);
  // Το κείμενο του χρήστη έμεινε στην αναφορά.
  const { rows: rep } = await pool.query(`SELECT kind, text FROM reports WHERE incident_id = $1 ORDER BY created_at DESC LIMIT 1`, [fixedId]);
  expect(rep[0]).toMatchObject({ kind: 'still_broken', text: 'Η πόρτα δεν κλείνει.' });
});

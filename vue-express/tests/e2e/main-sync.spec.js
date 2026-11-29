// Όσα πρόσθεσε το main (Next.js) στις 29/11, μεταφερμένα στο Vue + Express:
//  · «Use mapped UniPoint campus demo locations»          → σημεία Τμήματος Πληροφορικής, χάρτης
//  · «Clarify amphitheater accessibility question»        → «Είναι προσβάσιμη η αίθουσα;»
//  · «Match report options to accessibility issue categories» → επιλογές ανά κατηγορία, «Άλλο»
//  · «Improve UniPoint keyboard and screen-reader navigation» → pins-κουμπιά, Esc, περιγραφές
import { test, expect } from '@playwright/test';

async function chooseCategory(page, code, label) {
  await page.goto(`/p/${code}/report/category`);
  await page.getByRole('radio', { name: new RegExp(`^${label}`) }).check();
  await page.getByRole('button', { name: 'Συνέχεια' }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${code}/report/details`));
}

test('αίθουσα: μόνο εμπόδια πρόσβασης, χωρίς «Λειτουργεί με διακοπές», περιγραφή προαιρετική', async ({ page }) => {
  await chooseCategory(page, 'EKPA-DI-ROOM-A56', 'Αίθουσα');
  const options = page.getByRole('group', { name: 'Γρήγορες επιλογές' }).getByRole('checkbox');
  await expect(options).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: 'Κάτι εμποδίζει την πρόσβαση' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /αναπηρικό αμαξίδιο/ })).toBeVisible();
  await expect(page.getByText(/Δεν λειτουργεί καθόλου|Λειτουργεί με διακοπές/)).toHaveCount(0);
  await expect(page.getByLabel(/Περιγραφή \(προαιρετικό\)/)).toBeVisible();
});

test('κυλιόμενη σκάλα: βλάβη, διακοπές και εμπόδιο', async ({ page }) => {
  await chooseCategory(page, 'AUEB-MAIN-ELV-2', 'Κυλιόμενη σκάλα');
  for (const name of ['Δεν λειτουργεί καθόλου', 'Λειτουργεί με διακοπές', 'Κάτι εμποδίζει την πρόσβαση']) {
    await expect(page.getByRole('checkbox', { name })).toBeVisible();
  }
});

test('«Άλλο»: χωρίς έτοιμες επιλογές, περιγραφή υποχρεωτική, μήνυμα λάθους με εστίαση', async ({ page }) => {
  await chooseCategory(page, 'EKPA-DI-STAIR-MAIN', 'Άλλο');
  await expect(page.locator('h1')).toHaveText('Περιγράψτε το πρόβλημα');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  const text = page.getByLabel(/Περιγραφή \(υποχρεωτικό\)/);
  await expect(text).toHaveAttribute('required', '');
  await expect(page.getByRole('button', { name: 'Παράλειψη και αποστολή' })).toHaveCount(0);

  await text.fill('   ');
  await page.getByRole('button', { name: 'Αποστολή', exact: true }).click();
  await expect(page.getByText('Περιγράψτε το πρόβλημα πριν από την αποστολή.').first()).toBeVisible();
  await expect(page).toHaveURL(/\/report\/details$/);
  await text.fill('Κλειστή δίοδος δίπλα στη σκάλα.');
  await expect(text).not.toHaveAttribute('aria-invalid', 'true');
});

test('αίθουσα: «Είναι προσβάσιμη η αίθουσα;» με Ναι / Όχι', async ({ page }) => {
  await page.goto('/p/EKPA-DI-AMPH');
  await expect(page.locator('h1')).toHaveText('Αμφιθέατρο');
  await expect(page.getByText('Προαύλιος χώρος').first()).toBeVisible();
  const q = page.getByRole('heading', { name: 'Είναι προσβάσιμη η αίθουσα;' });
  await expect(q).toBeVisible();
  const yes = page.getByRole('button', { name: 'Ναι', exact: true });
  await expect(yes).toHaveAttribute('aria-describedby', 'room-q-title');
  // Χωρίς ανοιχτό πρόβλημα: «Ναι» μόνο ευχαριστεί, «Όχι» ξεκινά αναφορά.
  await yes.click();
  await expect(page.getByRole('status').filter({ hasText: 'Ευχαριστούμε για την επιβεβαίωση.' })).toBeVisible();
  await page.getByRole('link', { name: 'Όχι', exact: true }).click();
  await expect(page).toHaveURL(/\/p\/EKPA-DI-AMPH\/report\/category$/);
});

test('κατάλογος κτιρίου: μόνο τα νέα σημεία, με τύπο και κατάσταση δεμένα στον σύνδεσμο', async ({ page }) => {
  await page.goto('/i/ekpa/di');
  await expect(page.getByRole('link', { name: 'Αμφιθέατρο', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ανελκυστήρας πτέρυγας Β' })).toHaveCount(0);
  const link = page.getByRole('link', { name: 'Αμφιθέατρο', exact: true });
  const ids = (await link.getAttribute('aria-describedby')).split(' ');
  const described = await Promise.all(ids.map((id) => page.locator(`#${id}`).innerText()));
  expect(described.join(' ')).toContain('Αίθουσα');
  expect(described.join(' ')).toContain('Χωρίς αναφερόμενο πρόβλημα');
});

test('χάρτης: εστίαση στο Τμήμα Πληροφορικής, pins-κουμπιά, Enter / Esc με επιστροφή εστίασης', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'ίδια λογική· στο κινητό ελέγχεται από τη λίστα');
  await page.goto('/map');
  await expect(page.getByText('Τμήμα Πληροφορικής και Τηλεπικοινωνιών ΕΚΠΑ')).toBeVisible();
  const pin = page.getByRole('button', { name: /^Αμφιθέατρο, Ισόγειο, Προαύλιος χώρος/ });
  await expect(pin).toBeVisible();
  await expect(pin).toHaveAttribute('aria-expanded', 'false');

  await pin.focus();
  await page.keyboard.press('Enter');
  await expect(pin).toHaveAttribute('aria-expanded', 'true');
  const link = page.getByRole('link', { name: 'Σελίδα σημείου: Αμφιθέατρο' });
  await expect(link).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(pin).toHaveAttribute('aria-expanded', 'false');
  await expect(pin).toBeFocused();

  // Ανοίγει ξανά και ο σύνδεσμος οδηγεί στη σελίδα του σημείου.
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/p\/EKPA-DI-AMPH$/);

  await page.goto('/map');
  await page.getByRole('link', { name: 'Προβολή όλων των ιδρυμάτων' }).click();
  await expect(page).toHaveURL(/scope=all/);
  await expect(page.getByText('Όλα τα ιδρύματα')).toBeVisible();
});

test('λίστα του Τμήματος: όλα τα σημεία από τον σύνδεσμο του χάρτη', async ({ page }) => {
  await page.goto('/list?institution=ekpa&building=di&show=all');
  await expect(page.locator('h1')).toHaveText('Όλα τα σημεία');
  await expect(page.getByRole('link', { name: 'Τουαλέτες προαυλίου' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ανελκυστήρας Ιατρικής' })).toHaveCount(0);
});

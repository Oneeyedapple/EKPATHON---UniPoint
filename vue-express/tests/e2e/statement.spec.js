// Δήλωση προσβασιμότητας: όλα τα στοιχεία του ευρωπαϊκού υποδείγματος, χωρίς κενά «συμπληρώνεται».
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('δήλωση: πρότυπο, νόμος, κατάσταση, εξαιρέσεις, πληκτρολόγιο, επικοινωνία, ημερομηνία', async ({ page }) => {
  await page.goto('/accessibility');
  for (const h of ['Πρότυπο και νομοθεσία', 'Κατάσταση συμμόρφωσης', 'Τι δεν είναι πλήρως προσβάσιμο', 'Πληκτρολόγιο', 'Πώς ελέγχθηκε', 'Επικοινωνία']) {
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
  }
  await expect(page.getByText(/WCAG 2\.2 σε επίπεδο AA.*ΕΝ 301 549.*Ν\. 4727\/2020/)).toBeVisible();
  await expect(page.getByText(/Tab περνά από όλο το κείμενο/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'team@unipoint.gr' })).toHaveAttribute('href', 'mailto:team@unipoint.gr');
  await expect(page.getByText('Η δήλωση καταρτίστηκε στις 29 Νοεμβρίου 2026.')).toBeVisible();
  await expect(page.getByText(/συμπληρώνεται/)).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/en/accessibility');
  await expect(page.getByRole('heading', { level: 2, name: 'Compliance status' })).toBeVisible();
});

// Αυτόματος έλεγχος axe (WCAG 2.2 AA) σε κάθε βασική σελίδα και σε όλα τα θέματα του πάνελ.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGES = [
  ['αρχική', '/'],
  ['ίδρυμα', '/i/ekpa'],
  ['κτίριο', '/i/ekpa/di'],
  ['σημείο (ανελκυστήρας)', '/p/EKPA-DI-ELV-B'],
  ['σημείο (κλειστό πρόσφατα)', '/p/EKPA-MED-RMP-1'],
  ['βήμα 1α', '/p/EKPA-DI-ELV-B/report'],
  ['βήμα 2', '/p/EKPA-DI-ELV-A/report/category'],
  ['QR', '/p/EKPA-DI-ELV-A/qr'],
  ['λίστα', '/list'],
  ['χάρτης', '/map'],
  ['Δείκτης', '/index'],
  ['βοήθεια', '/help'],
  ['απόρρητο', '/privacy'],
  ['σύνδεση προσωπικού', '/staff/login'],
  ['αγγλικά', '/en'],
  ['άγνωστος κωδικός', '/p/NOPE-1'],
];
const THEMES = ['light', 'dark', 'contrast'];

for (const theme of THEMES) {
  test.describe(`θέμα ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((th) => localStorage.setItem('unipoint:a11y', JSON.stringify({ theme: th })), theme);
    });
    for (const [name, path] of PAGES) {
      test(`axe: ${name}`, async ({ page }, info) => {
        test.skip(info.project.name === 'mobile' && theme !== 'light', 'κινητό: μόνο ανοιχτό θέμα');
        await page.goto(path);
        await expect(page.locator('main h1')).toBeVisible();
        await page.waitForLoadState('networkidle');
        const builder = new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .exclude('.leaflet-tile-pane'); // πλακίδια χάρτη τρίτων
        // Pins που επικαλύπτονται (σημεία στο ίδιο κτίριο): εξαίρεση «ισοδύναμο» του WCAG 2.5.8,
        // γιατί η λίστα δίπλα στον χάρτη δίνει τους ίδιους συνδέσμους με στόχους ≥ 44 px.
        if (path === '/map') builder.disableRules(['target-size']);
        const results = await builder.analyze();
        const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
        expect(summary, summary.join('\n')).toEqual([]);
      });
    }
  });
}

test('κείμενο 200% σε κινητό: καμία λέξη δεν κόβεται, καμία οριζόντια κύλιση σελίδας', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('unipoint:a11y', JSON.stringify({ text: 200 })));
  await page.setViewportSize({ width: 412, height: 900 });
  for (const path of ['/', '/p/EKPA-DI-ELV-B', '/p/EKPA-MED-RMP-1', '/list', '/help', '/accessibility']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path}: οριζόντια κύλιση`).toBeLessThanOrEqual(0);
    // Τα tabs μένουν σε μία γραμμή (η μπάρα κυλά, δεν σπάει λέξεις).
    const tabHeights = await page.locator('nav.tabs .tab span').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    const line = Math.min(...tabHeights);
    for (const h of tabHeights) expect(h).toBeLessThan(line * 1.6);
  }
});

test('αναδιάταξη στα 320 px χωρίς οριζόντια κύλιση', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/', '/p/EKPA-DI-ELV-B', '/list', '/index']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path}: οριζόντια κύλιση`).toBeLessThanOrEqual(0);
  }
});

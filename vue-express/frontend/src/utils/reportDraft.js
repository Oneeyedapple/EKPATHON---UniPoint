// Πρόχειρο αναφοράς ανά σημείο, στο sessionStorage: κάθε βήμα έχει δικό του URL
// και το «Πίσω» του browser δουλεύει χωρίς να χάνονται οι επιλογές.
import { uuid } from '@/composables/core';

const key = (code) => `unipoint:draft:${code.toUpperCase()}`;

export function getDraft(code) {
  try {
    const d = JSON.parse(sessionStorage.getItem(key(code)) || 'null');
    if (d) return d;
  } catch {
    /* νέο πρόχειρο */
  }
  return { category: null, details: [], text: '', idempotencyKey: uuid() };
}

export function saveDraft(code, draft) {
  try {
    sessionStorage.setItem(key(code), JSON.stringify(draft));
  } catch {
    /* τίποτα */
  }
}

export function clearDraft(code) {
  try {
    sessionStorage.removeItem(key(code));
  } catch {
    /* τίποτα */
  }
}

// Το αποτέλεσμα της αποστολής για την οθόνη επιβεβαίωσης.
export function setOutcome(code, outcome) {
  try {
    sessionStorage.setItem(`unipoint:outcome:${code.toUpperCase()}`, JSON.stringify(outcome));
  } catch {
    /* τίποτα */
  }
}
export function getOutcome(code) {
  try {
    return JSON.parse(sessionStorage.getItem(`unipoint:outcome:${code.toUpperCase()}`) || 'null');
  } catch {
    return null;
  }
}

// Ρυθμίσεις προσβασιμότητας (όλες οι λειτουργίες ενός widget τύπου UserWay, ενσωματωμένες,
// χωρίς script τρίτων). Εφαρμόζονται με ιδιότητες data- στο <html> + CSS custom properties:
// δεν αλλάζει το HTML και δεν παρεμβαίνει στους αναγνώστες οθόνης.
// Πρώτη φορά: ό,τι λέει η συσκευή (prefers-*). Αλλαγές του χρήστη: μόνο localStorage.
// Η ίδια λογική τρέχει πριν σχεδιαστεί η σελίδα, από το script στο index.html (κράτα τα ίδια!).
import { reactive, watch } from 'vue';

const KEY = 'unipoint:a11y';

export const DEFAULTS = Object.freeze({
  profile: 'none', // none | motor | blind | colorblind | dyslexia | lowvision | cognitive | seizure | adhd
  theme: 'auto', // auto | light | dark | contrast | invert
  smartContrast: false, // όλα τα δευτερεύοντα κείμενα και περιγράμματα στη μέγιστη αντίθεση
  text: 100, // 100 | 125 | 150 | 175 | 200
  textSpacing: 0, // 0 | 1 | 2  (διάστημα γραμμάτων/λέξεων)
  lineHeight: 0, // 0 | 1 | 2  (1,5 · 1,9 · 2,3)
  align: 'auto', // auto | left | center | right
  saturation: 'normal', // normal | low | high | none
  links: false, // επισήμανση συνδέσμων
  reduceMotion: false, // παύση κινήσεων
  hideImages: false,
  dyslexia: false,
  cursor: 'normal', // normal | black | white  (μεγάλος κέρσορας)
  readingGuide: false,
  readingMask: false,
  tooltips: false,
  focus: false, // ενισχυμένη ένδειξη εστίασης
  speakOnFocus: false, // «αναγνώστης οθόνης»: διαβάζει ό,τι εστιάζεις/πατάς
  tabAll: true, // Tab σε όλο το κείμενο (όχι μόνο σε κουμπιά και συνδέσμους)· ενεργό από την αρχή, απενεργοποιείται από το 2ο Tab ή το πάνελ
  speechRate: 1, // 0.75 | 1 | 1.25
  listOnly: false, // μόνο λίστα, χωρίς χάρτη
});

// Έτοιμα προφίλ (όπως τα Accessibility Profiles του UserWay).
export const PROFILES = {
  motor: { reduceMotion: true, tooltips: true, focus: true, cursor: 'black' },
  blind: { speakOnFocus: true, tabAll: true, reduceMotion: true, listOnly: true },
  colorblind: { saturation: 'high', smartContrast: true },
  dyslexia: { dyslexia: true, reduceMotion: true },
  lowvision: { text: 150, smartContrast: true, cursor: 'black', focus: true, links: true, tabAll: true },
  cognitive: { smartContrast: true, text: 125, reduceMotion: true, readingGuide: true, tooltips: true, tabAll: true },
  seizure: { reduceMotion: true, saturation: 'low' },
  adhd: { reduceMotion: true, readingMask: true, saturation: 'low' },
};

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    // Παλιές ρυθμίσεις (v0.2): underline → links, spacing → lineHeight.
    if (s.underline) s.links = true;
    if (s.spacing && !s.lineHeight) s.lineHeight = 1;
    delete s.underline;
    delete s.spacing;
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) if (k in s) out[k] = s[k];
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

export const a11y = reactive(read());

const mq = (q) => window.matchMedia?.(q).matches;

// Ιδιότητες που γράφονται ως data-a11y-<όνομα> όταν διαφέρουν από την προεπιλογή.
const ATTRS = ['smartContrast', 'textSpacing', 'lineHeight', 'align', 'saturation', 'links', 'hideImages', 'dyslexia', 'cursor', 'focus', 'listOnly'];
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function apply() {
  const d = document.documentElement;
  const theme =
    a11y.theme !== 'auto' ? a11y.theme : mq('(prefers-contrast: more)') ? 'contrast' : mq('(prefers-color-scheme: dark)') ? 'dark' : 'light';
  d.dataset.theme = theme === 'invert' ? 'light' : theme;
  d.dataset.text = String(a11y.text);
  d.dataset.motion = a11y.reduceMotion || mq('(prefers-reduced-motion: reduce)') ? 'reduce' : 'full';
  for (const k of ATTRS) {
    const attr = `data-a11y-${kebab(k)}`;
    const v = a11y[k];
    if (v === DEFAULTS[k] || v === false) d.removeAttribute(attr);
    else d.setAttribute(attr, v === true ? 'on' : String(v));
  }
  // «Tab σε όλο το κείμενο» είναι ενεργό από προεπιλογή, οπότε η ένδειξη γράφεται όποτε είναι ενεργό.
  if (a11y.tabAll) d.setAttribute('data-a11y-tab-all', 'on');
  else d.removeAttribute('data-a11y-tab-all');
  // Αναστροφή χρωμάτων και κορεσμός: ένα κοινό filter στο <html>.
  const filters = [];
  if (theme === 'invert') filters.push('invert(1) hue-rotate(180deg)');
  if (a11y.saturation === 'low') filters.push('saturate(0.5)');
  if (a11y.saturation === 'high') filters.push('saturate(2)');
  if (a11y.saturation === 'none') filters.push('grayscale(1)');
  if (filters.length) {
    d.style.setProperty('--a11y-filter', filters.join(' '));
    d.setAttribute('data-a11y-filter', theme === 'invert' ? 'invert' : 'on');
  } else {
    d.style.removeProperty('--a11y-filter');
    d.removeAttribute('data-a11y-filter');
  }
  // Οι παλιές ιδιότητες v0.2, αν έμειναν από προηγούμενη σελίδα.
  for (const old of ['dyslexia', 'underline', 'spacing', 'listOnly']) delete d.dataset[old];
}

// Η ανάγνωση κατά την εστίαση χωρίς Tab στο κείμενο θα διάβαζε μόνο κουμπιά: ανοίγει και το «Tab σε όλο το κείμενο».
watch(
  () => a11y.speakOnFocus,
  (on, was) => {
    if (on && !was) a11y.tabAll = true;
  },
);

watch(
  a11y,
  () => {
    apply();
    try {
      localStorage.setItem(KEY, JSON.stringify(a11y));
    } catch {
      /* χωρίς αποθήκευση: ισχύει ως το κλείσιμο */
    }
  },
  { deep: true },
);

export function resetA11y() {
  Object.assign(a11y, DEFAULTS);
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* τίποτα */
  }
}

export function applyProfile(name) {
  Object.assign(a11y, DEFAULTS, PROFILES[name] ?? {}, { profile: PROFILES[name] ? name : 'none' });
}

export const activeCount = () => Object.keys(DEFAULTS).filter((k) => k !== 'profile' && a11y[k] !== DEFAULTS[k]).length;

for (const q of ['(prefers-color-scheme: dark)', '(prefers-contrast: more)', '(prefers-reduced-motion: reduce)']) {
  window.matchMedia?.(q).addEventListener?.('change', apply);
}

export const motionOk = () => document.documentElement.dataset.motion !== 'reduce';

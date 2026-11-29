// Γλώσσες χωρίς εξωτερικό πακέτο. Τα κείμενα ζουν ΜΟΝΟ στα el.json / en.json.
//   t('nav.map')                         → «Χάρτης» / «Map»
//   t('home.openProblems', { n: 3 })     → πληθυντικός με Intl.PluralRules (zero/one/other)
//   tm('help.steps')                     → πίνακας/αντικείμενο αυτούσιο
// Η γλώσσα έρχεται από το URL (πρόθεμα /en), ώστε κάθε σελίδα να έχει δικό της σύνδεσμο.
import { ref } from 'vue';
import el from './el.json';
import en from './en.json';

const MESSAGES = { el, en };
export const LOCALES = { el: 'el-GR', en: 'en-GB' };
export const locale = ref(document.documentElement.lang === 'en' ? 'en' : 'el');

export function setLocale(id) {
  if (!(id in MESSAGES)) return;
  locale.value = id;
  document.documentElement.lang = id;
}

const lookup = (obj, key) => key.split('.').reduce((n, k) => (n == null ? undefined : n[k]), obj);

export function tm(key) {
  return lookup(MESSAGES[locale.value], key) ?? lookup(el, key);
}

export function t(key, params = {}) {
  let value = tm(key);
  if (value == null) return key;
  if (typeof value === 'object' && !Array.isArray(value) && 'other' in value) {
    const n = Number(params.n ?? 0);
    value = n === 0 && value.zero ? value.zero : value[new Intl.PluralRules(LOCALES[locale.value]).select(n)] ?? value.other;
  }
  if (typeof value !== 'string') return key;
  return value.replace(/\{(\w+)\}/g, (_, name) => (params[name] ?? `{${name}}`).toString());
}

// Όνομα σε δύο γλώσσες ({ el, en }) στην τρέχουσα γλώσσα.
export const pick = (names, fallback = '') => names?.[locale.value] || names?.el || fallback;

export const localeTag = () => LOCALES[locale.value];

// Διαδρομή με το σωστό πρόθεμα γλώσσας: lp('/map') → '/en/map' στα αγγλικά.
export const lp = (path) => (locale.value === 'en' ? `/en${path === '/' ? '' : path}` : path);

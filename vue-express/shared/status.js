// Κανόνες επιπέδου κοινότητας και επίσημης κατάστασης.
// Η βάση έχει το ίδιο κανόνα στη συνάρτηση community_level() (db/sql/03_logic.sql).
// Εδώ ζει για το frontend (π.χ. αισιόδοξη ενημέρωση) και για τα τεστ.
import { CLOSING_STATUSES, CONFIRMED_STATUSES, OFFICIAL_STATUSES, ROLE_ACTIONS } from './constants.js';

/**
 * Επίπεδο κοινότητας ενός σημείου.
 *  0: χωρίς ανοιχτό συμβάν
 *  1: ένα άτομο ανέφερε, όχι επιβεβαιωμένο
 *  2: δύο ή περισσότερα άτομα
 *  3: επιβεβαιωμένο από το ίδρυμα
 * @param {{open:boolean, reporters:number, officialStatus:string}|null} incident
 */
export function communityLevel(incident) {
  if (!incident || !incident.open) return 0;
  if (CONFIRMED_STATUSES.includes(incident.officialStatus)) return 3;
  if ((incident.reporters ?? 0) >= 2) return 2;
  return 1;
}

// Χρώμα/σχήμα ανά επίπεδο (το κείμενο έρχεται από το i18n).
export const LEVEL_STYLE = {
  0: { tone: 'ok', icon: 'check-circle' },
  1: { tone: 'warn', icon: 'alert-triangle' },
  2: { tone: 'danger', icon: 'x-circle' },
  3: { tone: 'danger', icon: 'x-badge' },
};

export function isClosing(status) {
  return CLOSING_STATUSES.includes(status);
}

// Επιτρέπεται η μετάβαση; Από κλειστό συμβάν ξανανοίγει μόνο με recheck_requested.
export function canTransition(role, from, to) {
  if (!OFFICIAL_STATUSES.includes(to)) return false;
  if (!(ROLE_ACTIONS[role] ?? []).includes(to)) return false;
  if (from === to) return false;
  if (isClosing(from) && to !== 'recheck_requested') return false;
  return true;
}

// «ανοιχτό εδώ και 2 ώρες» → { value, unit } για Intl.RelativeTimeFormat.
export function elapsed(fromIso, now = new Date()) {
  const ms = now - new Date(fromIso);
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return { value: min, unit: 'minute' };
  const h = Math.round(min / 60);
  if (h < 48) return { value: h, unit: 'hour' };
  return { value: Math.round(h / 24), unit: 'day' };
}

/**
 * Εργάσιμες ώρες ανάμεσα σε δύο στιγμές (Δευτ.–Παρ., ωράριο ιδρύματος, ώρα Αθήνας).
 * @param {Date|string} from
 * @param {Date|string} to
 * @param {{start:number,end:number}} hours π.χ. {start: 8, end: 16}
 */
export function businessHours(from, to, hours = { start: 8, end: 16 }) {
  const a = new Date(from);
  const b = new Date(to);
  if (!(b > a)) return 0;
  let total = 0;
  // Βήμα 15 λεπτών: αρκετά ακριβές για «ανοιχτό εδώ και Χ εργάσιμες ώρες».
  const step = 15 * 60000;
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Athens',
    weekday: 'short',
    hour: 'numeric',
    hourCycle: 'h23',
  });
  for (let t = a.getTime(); t < b.getTime(); t += step) {
    const parts = Object.fromEntries(fmt.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
    const wd = parts.weekday;
    const h = Number(parts.hour);
    if (wd !== 'Sat' && wd !== 'Sun' && h >= hours.start && h < hours.end) total += 15;
  }
  return Math.round(total / 60);
}

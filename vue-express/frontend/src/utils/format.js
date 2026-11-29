// Ώρες και ημερομηνίες: στη βάση UTC, στην οθόνη ώρα Αθήνας στη γλώσσα του χρήστη.
import { elapsed } from '@unipoint/shared/status';
import { localeTag, t } from '@/i18n';

const TZ = 'Europe/Athens';

export const timeOf = (iso) =>
  iso ? new Date(iso).toLocaleTimeString(localeTag(), { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';

export const dateOf = (iso) =>
  iso ? new Date(iso).toLocaleDateString(localeTag(), { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }) : '';

export const dateTimeOf = (iso) =>
  iso
    ? new Date(iso).toLocaleString(localeTag(), {
        timeZone: TZ,
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : '';

// «πριν από 12 λεπτά» / «12 minutes ago»
export function ago(iso) {
  if (!iso) return '';
  const { value, unit } = elapsed(iso);
  return new Intl.RelativeTimeFormat(localeTag(), { numeric: 'auto' }).format(-value, unit);
}

// «2 ώρες» (διάρκεια, για «ανοιχτό εδώ και …»)
export function duration(iso) {
  const { value, unit } = elapsed(iso);
  return new Intl.NumberFormat(localeTag(), { style: 'unit', unit, unitDisplay: 'long' }).format(value);
}

export const openFor = (iso) => t('common.openFor', { time: duration(iso) });

// Λεπτά → «1 ώρα 50 λεπτά» / «4,5 ημέρες»
export function minutesHuman(min) {
  if (min === null || min === undefined) return t('index.noData');
  const nf = (v, unit) => new Intl.NumberFormat(localeTag(), { style: 'unit', unit, unitDisplay: 'long', maximumFractionDigits: 1 }).format(v);
  if (min < 60) return nf(Math.round(min), 'minute');
  if (min < 48 * 60) return nf(Math.round((min / 60) * 10) / 10, 'hour');
  return nf(Math.round((min / 1440) * 10) / 10, 'day');
}

export const telHref = (phone) => `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;

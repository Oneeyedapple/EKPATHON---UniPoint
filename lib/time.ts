const TZ = 'Europe/Athens';

export function clock(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('el-GR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ }).format(
    new Date(iso),
  );
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('el-GR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TZ,
  }).format(new Date(iso));
}

/** «πριν από 12 λεπτά», «πριν από 3 ώρες», «πριν από 2 ημέρες» */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'μόλις τώρα';
  if (mins < 60) return `πριν από ${mins} ${mins === 1 ? 'λεπτό' : 'λεπτά'}`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `πριν από ${hours} ${hours === 1 ? 'ώρα' : 'ώρες'}`;
  const days = Math.round(hours / 24);
  return `πριν από ${days} ${days === 1 ? 'ημέρα' : 'ημέρες'}`;
}

/** «εδώ και 2 ώρες» */
export function since(iso: string | null | undefined, now = Date.now()): string {
  return ago(iso, now).replace('πριν από', 'εδώ και');
}

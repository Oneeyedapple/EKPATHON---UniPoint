import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlaceFull } from '@/lib/data';
import { PlaceSummary } from '@/components/PlaceSummary';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Η αναφορά καταχωρίστηκε' };

const MESSAGES: Record<string, { title: string; text: string }> = {
  ok: { title: 'Ευχαριστούμε!', text: 'Η αναφορά καταχωρίστηκε και φαίνεται ήδη στον χάρτη.' },
  dup: { title: 'Ευχαριστούμε!', text: 'Το έχετε ήδη αναφέρει.' },
  held: { title: 'Ευχαριστούμε!', text: 'Η αναφορά καταχωρίστηκε και θα ελεγχθεί πρώτα από την ομάδα μας.' },
};

export default async function Done({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ r?: string; t?: string }>;
}) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  const sp = await searchParams;
  const m = MESSAGES[sp.r ?? 'ok'] ?? MESSAGES.ok;
  const t = Number(sp.t);
  const when = Number.isFinite(t) && t > 0 ? new Date(t).toISOString() : new Date().toISOString();
  return (
    <main>
      <div role="status">
        <h1 aria-describedby="report-result">{m.title}</h1>
        <p id="report-result">{m.text}</p>
        <p className="time-line">Ώρα αναφοράς: {dateTime(when)}</p>
      </div>
      <PlaceSummary place={place} label="Η αναφορά αφορά" />
      <p className="subtitle">
        Το ίδρυμα ενημερώνεται με την επόμενη σύνοψη, το αργότερο σε 15 λεπτά.
      </p>
      <div className="btn-stack">
        <Link className="btn btn-primary btn-lg" href={`/p/${place.code}`}>Δείτε το σημείο</Link>
        <Link className="btn btn-lg" href="/">Αρχική</Link>
      </div>
    </main>
  );
}

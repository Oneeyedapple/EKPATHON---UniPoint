import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlaceFull } from '@/lib/data';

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
  searchParams: Promise<{ r?: string }>;
}) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  const m = MESSAGES[(await searchParams).r ?? 'ok'] ?? MESSAGES.ok;
  return (
    <main>
      <div role="status">
        <h1>{m.title}</h1>
        <p>{m.text}</p>
      </div>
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

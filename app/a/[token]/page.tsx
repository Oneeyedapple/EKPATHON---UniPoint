import Link from 'next/link';
import { db } from '@/lib/supabase';
import { sha256 } from '@/lib/crypto';
import { categoryLabel } from '@/lib/text';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Επιβεβαίωση ενέργειας', robots: { index: false } };

/**
 * Σελίδα από το κουμπί του email. Το άνοιγμα (GET) δεν αλλάζει τίποτα,
 * ώστε τα φίλτρα email που «ανοίγουν» συνδέσμους να μην αλλάζουν κατάσταση.
 * Η αλλαγή γίνεται μόνο με το κουμπί (POST).
 */
export default async function ActionPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ done?: string; e?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;

  if (sp.done) {
    return (
      <main>
        <div role="status">
          <h1>Έγινε</h1>
          <p>Η κατάσταση άλλαξε σε «Σε εξέλιξη». Το κοινό συνεχίζει να βλέπει «Το ίδρυμα ενημερώθηκε».</p>
        </div>
        <p>Όταν διορθωθεί, πατήστε «Αποκαταστάθηκε» από την καρτέλα του συμβάντος.</p>
        <p><Link className="btn" href="/staff">Άνοιγμα πίνακα συμβάντων</Link></p>
      </main>
    );
  }

  const valid = /^[0-9a-f]{48}$/.test(token);
  const { data: tok } = valid
    ? await db().from('action_tokens').select('*').eq('token_hash', await sha256(token)).maybeSingle()
    : { data: null };
  const expired = !tok || tok.used_at || new Date(tok.expires_at) < new Date();

  if (expired || sp.e) {
    return (
      <main>
        <h1>Ο σύνδεσμος έληξε</h1>
        <p>Ο σύνδεσμος έχει ήδη χρησιμοποιηθεί ή δεν ισχύει πια. Συνδεθείτε στον πίνακα για να δείτε το συμβάν.</p>
        <p><Link className="btn" href="/staff">Σύνδεση στον πίνακα</Link></p>
      </main>
    );
  }

  const { data: inc } = await db()
    .from('incidents')
    .select('id, category, opened_at, places!incidents_place_id_fkey(name, floor, buildings(name))')
    .eq('id', tok.incident_id)
    .single();
  const place = inc?.places as unknown as { name: string; floor: string; buildings: { name: string } } | null;

  return (
    <main>
      <h1>Επιβεβαίωση: Σε εξέλιξη</h1>
      <div className="status-card">
        <p style={{ marginTop: 0 }}><strong>{place?.name}</strong></p>
        <p className="meta">{place?.buildings.name} · {place?.floor} · {categoryLabel(inc?.category)}</p>
        <p className="meta">Πρώτη αναφορά: {dateTime(inc?.opened_at)}</p>
      </div>
      <form action={`/api/a/${token}`} method="post">
        <button className="btn btn-primary btn-lg btn-block" type="submit">Επιβεβαίωση: Σε εξέλιξη</button>
      </form>
      <p className="hint">Για «Αποκαταστάθηκε» χρειάζεται σύνδεση στον πίνακα.</p>
    </main>
  );
}

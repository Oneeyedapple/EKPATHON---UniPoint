import Link from 'next/link';
import { db } from '@/lib/supabase';
import { StaffNav } from '@/components/StaffNav';
import { QR_PROBLEMS } from '@/lib/text';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ομάδα UniPoint' };

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
const MSG: Record<string, string> = {
  digest: 'Η σύνοψη στάλθηκε στα Εισερχόμενα επίδειξης.',
  nodigest: 'Δεν υπάρχει κάτι νέο για σύνοψη.',
  reset: 'Τα δεδομένα επίδειξης επανήλθαν.',
  qr: 'Η κατάσταση του QR άλλαξε.',
};

export default async function OpsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const sb = db();
  const [{ count: open }, { count: pending }, { count: held }, { data: qr }, { data: lastMail }] = await Promise.all([
    sb.from('incidents').select('id', { count: 'exact', head: true }).is('closed_at', null),
    sb.from('notification_outbox').select('id', { count: 'exact', head: true }).is('sent_at', null),
    sb.from('reports').select('id', { count: 'exact', head: true }).eq('held', true),
    sb.from('qr_reports').select('id, problem, status, created_at, places(code, name, buildings(name))').neq('status', 'replaced').order('created_at'),
    sb.from('demo_inbox').select('created_at').order('created_at', { ascending: false }).limit(1),
  ]);

  return (
    <main className="wide">
      <h1>Ομάδα UniPoint</h1>
      <StaffNav current="ops" />
      {sp.m && MSG[sp.m] && <p role="status" className="notice">{MSG[sp.m]}</p>}

      <h2>Επισκόπηση</h2>
      <ul>
        <li>Ανοιχτά συμβάντα: <strong>{open ?? 0}</strong></li>
        <li>Αναφορές που περιμένουν τη σύνοψη: <strong>{pending ?? 0}</strong></li>
        <li>Αναφορές σε αναμονή ελέγχου (spam): <strong>{held ?? 0}</strong></li>
        <li>Τελευταία σύνοψη: {lastMail?.[0] ? dateTime(lastMail[0].created_at) : 'καμία ακόμη'}</li>
      </ul>

      {DEMO && (
        <>
          <h2>Demo</h2>
          <div className="btn-row">
            <form action="/api/ops/digest" method="post">
              <button className="btn btn-primary" type="submit">Αποστολή σύνοψης τώρα</button>
            </form>
            <form action="/api/ops/reset" method="post">
              <button className="btn btn-danger" type="submit">Επαναφορά δεδομένων επίδειξης</button>
            </form>
            <Link className="btn" href="/ops/inbox">Εισερχόμενα επίδειξης</Link>
          </div>
          <p className="hint">Η επαναφορά σβήνει όλες τις αναφορές και ξαναφορτώνει την αρχική εικόνα του demo.</p>
        </>
      )}

      <h2>Ουρά QR ({qr?.length ?? 0})</h2>
      {(qr ?? []).length === 0 ? (
        <p>Κανένα χαλασμένο QR.</p>
      ) : (
        <ul className="plain-list">
          {(qr ?? []).map((q) => {
            const p = q.places as unknown as { code: string; name: string; buildings: { name: string } };
            return (
              <li key={q.id} className="card">
                <strong>{p.name}</strong> · {p.buildings.name} · <code>{p.code}</code>
                <p className="hint" style={{ margin: '0.25rem 0' }}>
                  {QR_PROBLEMS.find((x) => x.id === q.problem)?.label} · {dateTime(q.created_at)} ·{' '}
                  {q.status === 'printed' ? 'τυπώθηκε νέο' : 'σε αναμονή'}
                </p>
                <div className="btn-row" style={{ margin: 0 }}>
                  <Link className="btn" href={`/staff/qr?c=${p.code}`}>Εκτύπωση νέου</Link>
                  <form action={`/api/ops/qr/${q.id}`} method="post">
                    <input type="hidden" name="status" value={q.status === 'printed' ? 'replaced' : 'printed'} />
                    <button className="btn" type="submit">
                      {q.status === 'printed' ? 'Αντικαταστάθηκε' : 'Σημείωση: τυπώθηκε'}
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

import Link from 'next/link';
import { db } from '@/lib/supabase';
import { StaffNav } from '@/components/StaffNav';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Εισερχόμενα επίδειξης' };

export default async function Inbox({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const { data: mails } = await db()
    .from('demo_inbox')
    .select('id, to_label, subject, created_at, institutions(short_name)')
    .order('created_at', { ascending: false })
    .limit(30);

  return (
    <main>
      <h1>Εισερχόμενα επίδειξης</h1>
      <StaffNav current="inbox" />
      <p>
        Στο demo τα email δεν φεύγουν σε πραγματικές διευθύνσεις: εμφανίζονται εδώ. Η σύνοψη τρέχει κάθε 15 λεπτά
        ή με το κουμπί.
      </p>
      {sp.m === 'digest' && <p role="status" className="notice">Η σύνοψη στάλθηκε.</p>}
      {sp.m === 'nodigest' && <p role="status" className="notice">Δεν υπάρχει κάτι νέο για σύνοψη.</p>}
      <form action="/api/ops/digest" method="post">
        <button className="btn btn-primary" type="submit">Αποστολή σύνοψης τώρα</button>
      </form>
      {(mails ?? []).length === 0 ? (
        <p>Δεν υπάρχουν email ακόμη.</p>
      ) : (
        <ul className="plain-list">
          {(mails ?? []).map((m) => (
            <li key={m.id}>
              <Link className="card-link" href={`/ops/inbox/${m.id}`}>
                <span>
                  <span className="title">{m.subject}</span>
                  <br />
                  <span className="sub">
                    Προς: {m.to_label} · {(m.institutions as unknown as { short_name: string } | null)?.short_name} ·{' '}
                    {dateTime(m.created_at)}
                  </span>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

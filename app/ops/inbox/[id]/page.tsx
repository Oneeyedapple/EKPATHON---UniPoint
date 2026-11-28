import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { StaffNav } from '@/components/StaffNav';
import { StatusBadge } from '@/components/StatusBadge';
import type { Level } from '@/lib/text';
import { categoryLabel } from '@/lib/text';
import { clock, dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Email σύνοψης' };

type Item = {
  code: string;
  name: string;
  hint?: string | null;
  building: string;
  floor: string;
  category: string;
  level: Level;
  reports: number;
  first_at: string;
  last_at: string;
  texts: string[];
  incident_id: string;
  token: string;
};

export default async function MailView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { data: mail } = await db().from('demo_inbox').select('*').eq('id', Number(id)).maybeSingle();
  if (!mail) notFound();
  const items = (mail.body?.items ?? []) as Item[];

  return (
    <main>
      <StaffNav current="inbox" />
      <p><Link href="/ops/inbox">← Εισερχόμενα</Link></p>
      <article className="mail" aria-labelledby="mail-subject">
        <header className="mail-head">
          <h1 id="mail-subject" style={{ fontSize: '1.3rem' }}>{mail.subject}</h1>
          <p><strong>Από:</strong> UniPoint</p>
          <p><strong>Προς:</strong> {mail.to_label} · {mail.body?.institution}</p>
          <p><strong>Ημερομηνία:</strong> {dateTime(mail.created_at)}</p>
        </header>
        <div className="mail-body">
          <p>Νέες αναφορές προβλημάτων προσβασιμότητας από το UniPoint, ομαδοποιημένες ανά σημείο.</p>
          {items.map((it) => (
            <section key={it.incident_id} className="mail-item" aria-labelledby={`it-${it.incident_id}`}>
              <h2 id={`it-${it.incident_id}`} style={{ marginTop: 0, fontSize: '1.15rem' }}>
                {it.name} · {it.building} · {it.floor}
              </h2>
              {it.hint && <p style={{ fontWeight: 600 }}>{it.hint}</p>}
              <p>
                <StatusBadge level={it.level} /> {' '}
                {categoryLabel(it.category)} · {it.reports} {it.reports === 1 ? 'αναφορά' : 'αναφορές'} ·{' '}
                {clock(it.first_at)}–{clock(it.last_at)}
              </p>
              {it.texts.length > 0 && (
                <ul>
                  {it.texts.map((t, i) => (
                    <li key={i}>«{t}»</li>
                  ))}
                </ul>
              )}
              <div className="btn-row">
                <Link className="btn btn-primary" href={`/a/${it.token}`}>Σε εξέλιξη</Link>
                <Link className="btn" href={`/staff/incidents/${it.incident_id}`}>Αποκαταστάθηκε (ζητά σύνδεση)</Link>
              </div>
            </section>
          ))}
          <p className="hint">
            Αυτό το email στάλθηκε επειδή η υπηρεσία σας είναι ορισμένη παραλήπτης από το ίδρυμα.
          </p>
        </div>
      </article>
    </main>
  );
}

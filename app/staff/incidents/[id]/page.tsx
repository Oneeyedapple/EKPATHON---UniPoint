import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { getIncident } from '@/lib/data';
import { StaffNav } from '@/components/StaffNav';
import { StatusBadge } from '@/components/StatusBadge';
import type { Level } from '@/lib/text';
import { INTERNAL_STATUS, categoryLabel } from '@/lib/text';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Καρτέλα συμβάντος' };

const KIND = { problem: 'Αναφορά προβλήματος', still_broken: '«Ναι, υπάρχει πρόβλημα»', works: '«Όχι, λειτουργεί»' } as const;
const EVENT: Record<string, string> = {
  opened: 'Άνοιξε',
  in_progress: 'Σε εξέλιξη',
  resolved_by_institution: 'Αποκαταστάθηκε από το ίδρυμα',
  resolved_by_community: 'Πράσινο από 3 «λειτουργεί»',
};

export default async function IncidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const inc = await getIncident(id);
  if (!inc) notFound();
  const sb = db();
  const [{ data: place }, { data: reports }, { data: events }] = await Promise.all([
    sb.from('places').select('*, buildings(name, institutions(short_name))').eq('id', inc.place_id).single(),
    sb.from('reports').select('*').eq('incident_id', id).order('created_at'),
    sb.from('incident_events').select('*').eq('incident_id', id).order('created_at'),
  ]);
  const b = place?.buildings as { name: string; institutions: { short_name: string } } | null;
  const isOpen = !inc.closed_at;

  return (
    <main>
      <StaffNav current="incidents" />
      <p><Link href="/staff">← Όλα τα συμβάντα</Link></p>
      <h1>{place?.name}</h1>
      {place?.location_hint && <p style={{ fontWeight: 600, margin: '0 0 0.25rem' }}>{place.location_hint}</p>}
      <p className="subtitle">
        {b?.institutions.short_name} · {b?.name} · {place?.floor} · {categoryLabel(inc.category)}
      </p>

      {sp.ok && (
        <p role="status" className="notice">
          {sp.ok === 'resolved' ? 'Το σημείο είναι ξανά πράσινο.' : 'Η κατάσταση άλλαξε σε «Σε εξέλιξη».'}
        </p>
      )}

      <div className="status-card">
        {isOpen ? <StatusBadge level={(place?.level ?? 1) as Level} large /> : <StatusBadge level={0} large />}
        <p><strong>Κατάσταση:</strong> {INTERNAL_STATUS[inc.internal_status]}</p>
        <p className="meta">Άνοιξε {dateTime(inc.opened_at)}{inc.closed_at ? ` · έκλεισε ${dateTime(inc.closed_at)}` : ''}</p>
      </div>

      {isOpen && (
        <form action={`/api/staff/incidents/${id}`} method="post" className="btn-stack">
          {inc.internal_status !== 'in_progress' && (
            <button className="btn btn-lg" type="submit" name="action" value="in_progress">Σε εξέλιξη</button>
          )}
          <button className="btn btn-primary btn-lg" type="submit" name="action" value="resolve">Αποκαταστάθηκε</button>
          <p className="hint">Το «Αποκαταστάθηκε» κάνει το σημείο αμέσως πράσινο για όλους.</p>
        </form>
      )}

      <h2>Αναφορές ({reports?.length ?? 0})</h2>
      <ol>
        {(reports ?? []).map((r) => (
          <li key={r.id} style={{ marginBottom: '0.75rem' }}>
            <strong>{KIND[r.kind as keyof typeof KIND]}</strong> · {dateTime(r.created_at)}
            {r.held && <span className="error-text"> · σε αναμονή ελέγχου</span>}
            {r.details?.length > 0 && <div className="hint">{r.details.join(' · ')}</div>}
            {r.body && <blockquote style={{ margin: '0.25rem 0 0 1rem' }}>{r.body}</blockquote>}
          </li>
        ))}
      </ol>

      <h2>Ιστορικό</h2>
      <ol>
        {(events ?? []).map((e) => (
          <li key={e.id}>{EVENT[e.kind] ?? e.kind} · {dateTime(e.created_at)}</li>
        ))}
      </ol>
    </main>
  );
}

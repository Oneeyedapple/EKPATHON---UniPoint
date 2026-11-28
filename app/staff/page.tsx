import Link from 'next/link';
import { db } from '@/lib/supabase';
import { getAllPlacesFull } from '@/lib/data';
import { StaffNav } from '@/components/StaffNav';
import { StatusBadge } from '@/components/StatusBadge';
import { LiveRefresh } from '@/components/LiveRefresh';
import { INTERNAL_STATUS, categoryLabel } from '@/lib/text';
import { since, dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Συμβάντα' };

export default async function StaffHome() {
  const [places, incRes] = await Promise.all([
    getAllPlacesFull(),
    db().from('incidents').select('*').order('opened_at', { ascending: false }).limit(60),
  ]);
  const byId = new Map(places.map((p) => [p.id, p]));
  const incidents = (incRes.data ?? []).filter((i) => byId.has(i.place_id));
  const open = incidents.filter((i) => !i.closed_at).sort((a, b) => a.opened_at.localeCompare(b.opened_at));
  const closed = incidents.filter((i) => i.closed_at).slice(0, 15);

  return (
    <main className="wide">
      <LiveRefresh />
      <h1>Συμβάντα</h1>
      <StaffNav current="incidents" />

      <h2>Ανοιχτά ({open.length})</h2>
      {open.length === 0 ? (
        <p>Κανένα ανοιχτό συμβάν.</p>
      ) : (
        <div className="table-wrap" role="region" aria-label="Ανοιχτά συμβάντα" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Σημείο</th>
                <th scope="col">Κατηγορία</th>
                <th scope="col">Χρώμα</th>
                <th scope="col">Κατάσταση</th>
                <th scope="col">Ανοιχτό</th>
              </tr>
            </thead>
            <tbody>
              {open.map((i) => {
                const p = byId.get(i.place_id)!;
                return (
                  <tr key={i.id}>
                    <th scope="row">
                      <Link href={`/staff/incidents/${i.id}`}>{p.name}</Link>
                      <div className="hint">
                        {p.location_hint ? `${p.location_hint} · ` : ''}
                        {p.institution.short_name} · {p.building.name} · {p.floor}
                      </div>
                    </th>
                    <td>{categoryLabel(i.category)}</td>
                    <td><StatusBadge level={p.level} /></td>
                    <td>{INTERNAL_STATUS[i.internal_status]}</td>
                    <td>{since(i.opened_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2>Κλειστά (τελευταία)</h2>
      <ul>
        {closed.map((i) => {
          const p = byId.get(i.place_id)!;
          return (
            <li key={i.id}>
              <Link href={`/staff/incidents/${i.id}`}>{p.name}</Link> · {p.institution.short_name} · έκλεισε {dateTime(i.closed_at)}{' '}
              ({i.close_reason === 'community' ? 'από 3 «λειτουργεί»' : 'από το ίδρυμα'})
            </li>
          );
        })}
      </ul>
    </main>
  );
}

import Link from 'next/link';
import { getAllPlacesFull } from '@/lib/data';
import { MapView, type MapPoint } from '@/components/MapView';
import { LiveRefresh } from '@/components/LiveRefresh';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Χάρτης' };

export default async function MapPage() {
  const places = await getAllPlacesFull();
  const points: MapPoint[] = places.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    building: p.building.name,
    institution: p.institution.short_name,
    level: p.level,
    lat: p.lat ?? p.building.lat,
    lng: p.lng ?? p.building.lng,
  }));
  const open = places.filter((p) => p.level > 0).length;

  return (
    <main className="wide">
      <LiveRefresh names={Object.fromEntries(places.map((p) => [p.id, p.name]))} />
      <h1>Χάρτης</h1>
      <p>
        {open === 0 ? 'Κανένα αναφερόμενο πρόβλημα αυτή τη στιγμή.' : `${open} σημεία με αναφερόμενο πρόβλημα.`}{' '}
        <Link href="/list">Δείτε τα ίδια ως λίστα</Link>.
      </p>
      <ul className="legend" aria-label="Υπόμνημα">
        <li><StatusBadge level={0} /></li>
        <li><StatusBadge level={1} /></li>
        <li><StatusBadge level={2} /></li>
      </ul>
      <p className="listonly-note notice">
        Έχετε επιλέξει «Μόνο λίστα». <Link href="/list">Άνοιγμα της Λίστας</Link>.
      </p>
      <div className="map-only">
        <MapView points={points} />
        <p className="hint">Με το πληκτρολόγιο: Tab για να περάσετε από τα σημεία, Enter για λεπτομέρειες, + και − για ζουμ.</p>
      </div>
    </main>
  );
}

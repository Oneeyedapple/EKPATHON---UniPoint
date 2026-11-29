import Link from 'next/link';
import { getAllPlacesFull, isPubliclyListed } from '@/lib/data';
import { MapView, type MapPoint } from '@/components/MapView';
import { LiveRefresh } from '@/components/LiveRefresh';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Χάρτης' };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const allPlaces = (await getAllPlacesFull()).filter(isPubliclyListed);
  const showCampus = process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && (await searchParams).scope !== 'all';
  const places = showCampus
    ? allPlaces.filter((p) => p.institution.slug === 'ekpa' && p.building.slug === 'di')
    : allPlaces;
  const points: MapPoint[] = places.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    floor: p.floor,
    building: p.building.name,
    institution: p.institution.short_name,
    level: p.level,
    lat: p.lat ?? p.building.lat,
    lng: p.lng ?? p.building.lng,
  }));
  const open = places.filter((p) => p.level > 0).length;
  const listUrl = showCampus ? '/list?inst=ekpa&building=di&show=all' : '/list?show=all';

  return (
    <main className="wide">
      <LiveRefresh names={Object.fromEntries(places.map((p) => [p.id, p.name]))} />
      <h1>Χάρτης</h1>
      {process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && (
        <p>
          {showCampus ? 'Τμήμα Πληροφορικής και Τηλεπικοινωνιών ΕΚΠΑ · ' : 'Όλα τα ιδρύματα · '}
          <Link href={showCampus ? '/map?scope=all' : '/map'}>
            {showCampus ? 'Προβολή όλων των ιδρυμάτων' : 'Εστίαση στο Τμήμα Πληροφορικής'}
          </Link>
        </p>
      )}
      <p>
        {open === 0 ? 'Κανένα αναφερόμενο πρόβλημα αυτή τη στιγμή.' : `${open} σημεία με αναφερόμενο πρόβλημα.`}{' '}
        <Link href={listUrl}>Δείτε τα ίδια ως λίστα</Link>.
      </p>
      <ul className="legend" aria-label="Υπόμνημα">
        <li><StatusBadge level={0} /></li>
        <li><StatusBadge level={1} /></li>
        <li><StatusBadge level={2} /></li>
      </ul>
      <p className="listonly-note notice">
        Έχετε επιλέξει «Μόνο λίστα». <Link href={listUrl}>Άνοιγμα της Λίστας</Link>.
      </p>
      <div className="map-only">
        <MapView key={showCampus ? 'campus' : 'all'} points={points} maxFitZoom={showCampus ? 19 : 17} />
        <p className="hint">Με το πληκτρολόγιο: Tab για τα σημεία, Enter ή Space για λεπτομέρειες, Escape για κλείσιμο, + και − για ζουμ.</p>
      </div>
    </main>
  );
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getBuilding, getInstitution, getPlaces, isPubliclyListed } from '@/lib/data';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { StatusBadge } from '@/components/StatusBadge';
import { KindIcon } from '@/components/Icons';
import { KIND_LABEL } from '@/lib/text';
import { LiveRefresh } from '@/components/LiveRefresh';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ inst: string; building: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const inst = await getInstitution(p.inst);
  const b = inst ? await getBuilding(inst.id, p.building) : null;
  return { title: b?.name ?? 'Κτίριο' };
}

export default async function BuildingPage({ params }: Props) {
  const p = await params;
  const inst = await getInstitution(p.inst);
  if (!inst) notFound();
  const building = await getBuilding(inst.id, p.building);
  if (!building) notFound();
  const places = (await getPlaces(building.id)).filter(isPubliclyListed);

  const floors = new Map<string, typeof places>();
  for (const pl of places) {
    if (!floors.has(pl.floor)) floors.set(pl.floor, []);
    floors.get(pl.floor)!.push(pl);
  }

  return (
    <main>
      <LiveRefresh names={Object.fromEntries(places.map((x) => [x.id, x.name]))} />
      <Breadcrumbs
        items={[
          { href: '/', label: 'Αρχική' },
          { href: `/i/${inst.slug}`, label: inst.short_name },
          { label: building.name },
        ]}
      />
      <h1>{building.name}</h1>
      <p className="subtitle">{inst.short_name}{building.address ? ` · ${building.address}` : ''}</p>
      <p>Επιλέξτε σημείο για να δείτε την κατάστασή του ή να αναφέρετε πρόβλημα.</p>
      {[...floors.entries()].map(([floor, list]) => (
        <section key={floor} aria-labelledby={`floor-${floor}`}>
          <h2 id={`floor-${floor}`}>{floor}</h2>
          <ul className="plain-list">
            {list.map((pl) => (
              <li key={pl.id}>
                <Link className="card-link" href={`/p/${pl.code}`}>
                  <span style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                    <KindIcon kind={pl.kind} className="" />
                    <span>
                      <span className="title">{pl.name}</span>
                      <br />
                      <span className="sub">
                        {pl.location_hint ? `${pl.location_hint} · ` : ''}
                        {KIND_LABEL[pl.kind]}
                      </span>
                      <br />
                      <StatusBadge level={pl.level} />
                    </span>
                  </span>
                  <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

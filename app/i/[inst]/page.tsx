import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getBuildings, getInstitution, getPlaces, isPubliclyListed } from '@/lib/data';
import { Breadcrumbs } from '@/components/Breadcrumbs';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ inst: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const inst = await getInstitution((await params).inst);
  return { title: inst?.short_name ?? 'Ίδρυμα' };
}

export default async function InstitutionPage({ params }: Props) {
  const inst = await getInstitution((await params).inst);
  if (!inst) notFound();
  const buildings = await getBuildings(inst.id);
  const counts = await Promise.all(
    buildings.map(async (b) => {
      const places = (await getPlaces(b.id)).filter(isPubliclyListed);
      return { total: places.length, open: places.filter((p) => p.level > 0).length };
    }),
  );
  return (
    <main>
      <Breadcrumbs items={[{ href: '/', label: 'Αρχική' }, { label: inst.short_name }]} />
      <h1>{inst.name}</h1>
      <p>Επιλέξτε κτίριο.</p>
      <ul className="plain-list">
        {buildings.map((b, idx) => (
          <li key={b.id}>
            <Link className="card-link" href={`/i/${inst.slug}/${b.slug}`}>
              <span>
                <span className="title">{b.name}</span>
                <br />
                <span className="sub">
                  {b.address ? `${b.address} · ` : ''}
                  {counts[idx].total} σημεία
                  {counts[idx].open > 0 ? ` · ${counts[idx].open} με αναφερόμενο πρόβλημα` : ' · κανένα αναφερόμενο πρόβλημα'}
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

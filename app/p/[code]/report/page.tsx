import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlaceFull } from '@/lib/data';
import { CATEGORIES } from '@/lib/text';
import { KindIcon } from '@/components/Icons';
import { PlaceSummary } from '@/components/PlaceSummary';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ποιο είναι το πρόβλημα; (βήμα 1 από 2)' };

export default async function ReportStep1({ params }: { params: Promise<{ code: string }> }) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  const ordered = [...CATEGORIES].sort((a, b) => (a.id === place.kind ? -1 : b.id === place.kind ? 1 : 0));

  return (
    <main>
      <p className="step" id="report-step">Βήμα 1 από 2</p>
      <h1 id="q" aria-describedby="report-step report-context">Ποιο είναι το πρόβλημα;</h1>
      <PlaceSummary place={place} id="report-context" />
      <ul className="category-grid" aria-labelledby="q">
        {ordered.map((c) => (
          <li key={c.id}>
            <Link
              className={`category-btn${c.id === place.kind ? ' suggested' : ''}`}
              href={`/p/${place.code}/report/details?c=${c.id}`}
            >
              <KindIcon kind={c.id} />
              <span>
                <span className="name">{c.label}</span>
                <span className="hint">{c.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href={`/p/${place.code}`}>Πίσω στο σημείο</Link>
      </p>
    </main>
  );
}

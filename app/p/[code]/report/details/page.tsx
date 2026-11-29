import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getPlaceFull } from '@/lib/data';
import { CATEGORIES } from '@/lib/text';
import { DetailsForm } from '@/components/DetailsForm';
import { PlaceSummary } from '@/components/PlaceSummary';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Λεπτομέρειες αναφοράς (βήμα 2 από 2)' };

export default async function ReportStep2({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  const { c } = await searchParams;
  const category = CATEGORIES.find((x) => x.id === c);
  if (!category) redirect(`/p/${place.code}/report`);
  const isOther = category.id === 'other';

  return (
    <main>
      <p className="step" id="report-step">Βήμα 2 από 2</p>
      <h1 aria-describedby="report-step report-context">{isOther ? 'Περιγράψτε το πρόβλημα' : 'Θέλετε να προσθέσετε κάτι; (προαιρετικό)'}</h1>
      <PlaceSummary place={place} id="report-context" />
      {!isOther && (
        <p>
          <strong>Πρόβλημα:</strong> {category.label} ·{' '}
          <Link href={`/p/${place.code}/report`}>Αλλαγή</Link>
        </p>
      )}
      <DetailsForm key={category.id} code={place.code} category={category.id} />
      <p>
        <Link href={`/p/${place.code}/report`}>Πίσω στο βήμα 1</Link>
      </p>
    </main>
  );
}

import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getPlaceFull } from '@/lib/data';
import { CATEGORIES, categoryLabel } from '@/lib/text';
import { DetailsForm } from '@/components/DetailsForm';
import { PlaceSummary } from '@/components/PlaceSummary';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Θέλετε να προσθέσετε κάτι; (βήμα 2 από 2)' };

export default async function ReportStep2({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  const c = (await searchParams).c;
  if (!c || !CATEGORIES.some((x) => x.id === c)) redirect(`/p/${place.code}/report`);

  return (
    <main>
      <p className="step">Βήμα 2 από 2</p>
      <h1>Θέλετε να προσθέσετε κάτι; (προαιρετικό)</h1>
      <PlaceSummary place={place} />
      <p>
        <strong>Πρόβλημα:</strong> {categoryLabel(c)} ·{' '}
        <Link href={`/p/${place.code}/report`}>Αλλαγή</Link>
      </p>
      <DetailsForm code={place.code} category={c} />
      <p>
        <Link href={`/p/${place.code}/report`}>Πίσω στο βήμα 1</Link>
      </p>
    </main>
  );
}

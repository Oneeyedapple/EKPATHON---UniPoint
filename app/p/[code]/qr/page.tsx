import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPlaceFull } from '@/lib/data';
import { QrProblemForm } from '@/components/QrProblemForm';
import { PlaceSummary } from '@/components/PlaceSummary';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Χαλασμένο QR' };

export default async function QrProblemPage({ params }: { params: Promise<{ code: string }> }) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  return (
    <main>
      <h1>Τι συμβαίνει με το QR;</h1>
      <PlaceSummary place={place} label="QR του σημείου" />
      <p>Η δήλωση πηγαίνει στην ομάδα UniPoint, που θα αντικαταστήσει το QR.</p>
      <QrProblemForm code={place.code} />
      <p>
        <Link href={`/p/${place.code}`}>Πίσω στο σημείο</Link>
      </p>
    </main>
  );
}

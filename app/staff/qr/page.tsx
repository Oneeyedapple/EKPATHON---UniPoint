import Link from 'next/link';
import { getAllPlacesFull } from '@/lib/data';
import { KIND_LABEL } from '@/lib/text';
import { PrintButton } from '@/components/PrintButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Εκτύπωση QR' };

export default async function QrPrint({ searchParams }: { searchParams: Promise<{ b?: string; c?: string }> }) {
  const sp = await searchParams;
  const all = await getAllPlacesFull();
  const list = sp.c
    ? all.filter((p) => p.code === sp.c?.toUpperCase())
    : sp.b
      ? all.filter((p) => p.building.id === sp.b)
      : all;

  return (
    <main className="wide">
      <div className="no-print">
        <p><Link href="/staff/places">← Σημεία και QR</Link></p>
        <h1>Εκτύπωση QR ({list.length})</h1>
        <p>Κάθε κάρτα χωράει σε μισό A4. Τυπώστε σε κανονικό χαρτί ή αυτοκόλλητο.</p>
        <PrintButton />
      </div>
      <div className="qr-sheet">
        {list.map((p) => (
          <article key={p.id} className="qr-card" aria-label={`QR για ${p.name}`}>
            <p className="qr-call">Πρόβλημα προσβασιμότητας εδώ;</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/qr/${p.code}`} alt={`QR για το σημείο ${p.name}`} width={260} height={260} />
            <p className="qr-title">{p.name}</p>
            {p.location_hint && <p style={{ margin: 0, fontWeight: 600 }}>{p.location_hint}</p>}
            <p style={{ margin: 0 }}>{p.building.name} · {p.floor} · {KIND_LABEL[p.kind]}</p>
            <p style={{ margin: '0.5rem 0 0' }}>Σαρώστε με την κάμερα · UniPoint</p>
            <p className="qr-code">{p.code}</p>
          </article>
        ))}
      </div>
    </main>
  );
}

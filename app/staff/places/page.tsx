import Link from 'next/link';
import { getAllPlacesFull } from '@/lib/data';
import { StaffNav } from '@/components/StaffNav';
import { StatusBadge } from '@/components/StatusBadge';
import { KIND_LABEL } from '@/lib/text';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Σημεία και QR' };

const QR_STATUS: Record<string, string> = { ok: 'Εντάξει', reported: 'Αναφέρθηκε χαλασμένο', printed: 'Τυπώθηκε νέο' };

export default async function StaffPlaces() {
  const places = await getAllPlacesFull();
  const base = await siteUrl();
  const groups = new Map<string, typeof places>();
  for (const p of places) {
    const key = p.building.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }

  return (
    <main className="wide">
      <h1>Σημεία και QR</h1>
      <StaffNav current="places" />
      <p>
        Τα QR ανοίγουν τη διεύθυνση <code>{base}/p/…</code>. Αν δεν είναι η δημόσια διεύθυνση της Vercel,
        ορίστε το <code>NEXT_PUBLIC_SITE_URL</code> πριν τυπώσετε.
      </p>
      {[...groups.values()].map((list) => {
        const b = list[0].building;
        return (
          <section key={b.id} aria-labelledby={`b-${b.id}`}>
            <h2 id={`b-${b.id}`}>{list[0].institution.short_name} · {b.name}</h2>
            <p>
              <Link className="btn" href={`/staff/qr?b=${b.id}`}>Εκτύπωση QR όλου του κτιρίου ({list.length})</Link>
            </p>
            <div className="table-wrap" role="region" aria-label={b.name} tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Σημείο</th>
                    <th scope="col">Κωδικός</th>
                    <th scope="col">Χρώμα</th>
                    <th scope="col">QR</th>
                    <th scope="col"><span className="sr-only">Ενέργειες</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">
                        {p.name}
                        <div className="hint">{KIND_LABEL[p.kind]} · {p.floor}</div>
                      </th>
                      <td><code>{p.code}</code></td>
                      <td><StatusBadge level={p.level} /></td>
                      <td>{QR_STATUS[p.qr_status] ?? p.qr_status}</td>
                      <td>
                        <Link href={`/staff/qr?c=${p.code}`}>Εκτύπωση QR<span className="sr-only"> για {p.name}</span></Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </main>
  );
}

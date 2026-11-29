import Link from 'next/link';
import { getAllPlacesFull, getInstitutions, isPubliclyListed } from '@/lib/data';
import { StatusBadge } from '@/components/StatusBadge';
import { LiveRefresh } from '@/components/LiveRefresh';
import { KIND_LABEL } from '@/lib/text';
import { ago, clock } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Λίστα' };

type SP = { q?: string; inst?: string; building?: string; show?: string };

function norm(s: string) {
  return s.toLocaleLowerCase('el-GR').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export default async function ListPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim();
  const show = q ? 'all' : (sp.show ?? 'problems');
  const [places, institutions] = await Promise.all([getAllPlacesFull(), getInstitutions()]);

  let list = places.filter(isPubliclyListed);
  if (sp.inst) list = list.filter((p) => p.institution.slug === sp.inst);
  if (sp.building) list = list.filter((p) => p.building.slug === sp.building);
  if (show !== 'all') list = list.filter((p) => p.level > 0);
  if (q) {
    const nq = norm(q);
    list = list.filter((p) =>
      norm(`${p.name} ${p.building.name} ${p.institution.short_name} ${KIND_LABEL[p.kind]} ${p.code}`).includes(nq),
    );
  }
  list = [...list].sort((a, b) => b.level - a.level || (b.last_report_at ?? '').localeCompare(a.last_report_at ?? ''));

  const groups = new Map<string, typeof list>();
  for (const p of list) {
    const key = `${p.institution.short_name} · ${p.building.name}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }

  return (
    <main>
      <LiveRefresh names={Object.fromEntries(places.map((p) => [p.id, p.name]))} />
      <h1>Λίστα</h1>
      <form method="get" action="/list" className="card" aria-label="Φίλτρα">
        {sp.building && <input type="hidden" name="building" value={sp.building} />}
        <div className="field" style={{ marginTop: 0 }}>
          <label htmlFor="q">Αναζήτηση</label>
          <input id="q" name="q" type="search" defaultValue={q} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="inst">Ίδρυμα</label>
          <select id="inst" name="inst" defaultValue={sp.inst ?? ''}>
            <option value="">Όλα</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.slug}>{i.short_name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="show">Εμφάνιση</label>
          <select id="show" name="show" defaultValue={show}>
            <option value="problems">Μόνο σημεία με πρόβλημα</option>
            <option value="all">Όλα τα σημεία</option>
          </select>
        </div>
        <button type="submit" className="btn">Εφαρμογή</button>
      </form>

      <p role="status">
        {list.length === 0
          ? q
            ? 'Δεν βρέθηκε σημείο. Δοκιμάστε άλλη λέξη.'
            : 'Κανένα αναφερόμενο πρόβλημα εδώ.'
          : `${list.length} ${list.length === 1 ? 'σημείο' : 'σημεία'}.`}
      </p>

      {[...groups.entries()].map(([group, items]) => (
        <section key={group} aria-label={group}>
          <h2>{group}</h2>
          <ul className="plain-list">
            {items.map((p) => (
              <li key={p.id} className="card">
                <Link href={`/p/${p.code}`} aria-describedby={`list-meta-${p.id} list-status-${p.id}`} style={{ fontWeight: 700 }}>{p.name}</Link>
                <p className="hint" id={`list-meta-${p.id}`} style={{ margin: '0.15rem 0 0.4rem' }}>
                  {p.location_hint ? `${p.location_hint} · ` : ''}
                  {KIND_LABEL[p.kind]} · {p.floor}
                  {p.level > 0 && p.last_report_at
                    ? ` · τελευταία αναφορά ${ago(p.last_report_at)} (${clock(p.last_report_at)})`
                    : ''}
                </p>
                <span id={`list-status-${p.id}`}><StatusBadge level={p.level} /></span>
                {p.level > 0 && p.notified_at && <p className="hint" style={{ margin: '0.4rem 0 0' }}>Το ίδρυμα ενημερώθηκε.</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

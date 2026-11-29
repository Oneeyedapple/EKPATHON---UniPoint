import Link from 'next/link';
import { getInstitutions } from '@/lib/data';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const institutions = await getInstitutions();
  return (
    <main>
      <h1>Αναφέρετε πρόβλημα προσβασιμότητας</h1>
      <p>Σαρώστε το QR ή επιλέξτε σημείο. Η αναφορά θέλει 3 πατήματα και δεν χρειάζεται λογαριασμό.</p>

      <div className="notice">
        <p style={{ margin: 0 }}>
          <strong>Βλέπετε QR UniPoint;</strong> Σαρώστε το με την κάμερα του κινητού σας και θα ανοίξει
          κατευθείαν η σελίδα του σημείου.
        </p>
      </div>

      <h2>Επιλέξτε ίδρυμα</h2>
      <ul className="plain-list">
        {institutions.map((i) => (
          <li key={i.id}>
            {i.participating ? (
              <Link className="card-link" href={`/i/${i.slug}`} aria-labelledby={`institution-name-${i.id}`} aria-describedby={`institution-full-name-${i.id}`}>
                <span>
                  <span className="title" id={`institution-name-${i.id}`}>{i.short_name}</span>
                  <br />
                  <span className="sub" id={`institution-full-name-${i.id}`}>{i.name}</span>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            ) : (
              <div className="card">
                <strong>{i.short_name}</strong>
                <p className="sub" style={{ margin: 0 }}>
                  Αποχώρησε από το UniPoint στις {dateTime(i.withdrawn_at)}.
                </p>
              </div>
            )}
          </li>
        ))}
      </ul>

      <form action="/list" method="get" role="search" className="field">
        <label htmlFor="q">Αναζήτηση σημείου</label>
        <p className="hint" id="q-hint">Π.χ. «ανελκυστήρας» ή «τουαλέτα».</p>
        <div className="search-row">
          <input id="q" name="q" type="search" aria-describedby="q-hint" autoComplete="off" />
          <button className="btn" type="submit">Αναζήτηση</button>
        </div>
      </form>

    </main>
  );
}

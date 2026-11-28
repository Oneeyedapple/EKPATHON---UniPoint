import { db } from '@/lib/supabase';
import { IndexTable, type IndexRow } from '@/components/IndexTable';
import { dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Δείκτης Ανταπόκρισης' };

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export default async function IndexPage() {
  const { data, error } = await db().from('institution_index').select('*');
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({
    ...r,
    median_first_action_hours: r.median_first_action_hours == null ? null : Number(r.median_first_action_hours),
    median_to_green_hours: r.median_to_green_hours == null ? null : Number(r.median_to_green_hours),
    pct_no_action: r.pct_no_action == null ? null : Number(r.pct_no_action),
    pct_within_72h: r.pct_within_72h == null ? null : Number(r.pct_within_72h),
    places: Number(r.places),
    open_problems: Number(r.open_problems),
    reappeared: Number(r.reappeared),
  })) as (IndexRow & { withdrawn_at: string | null })[];
  const withdrawn = rows.filter((r) => !r.participating);

  return (
    <main className="wide">
      <h1>Δείκτης Ανταπόκρισης</h1>
      {DEMO && (
        <p className="notice">
          Δεδομένα επίδειξης. Ο Δείκτης δημοσιεύεται όταν υπάρχουν αρκετά πραγματικά δεδομένα.
        </p>
      )}
      <p>Πόσο γρήγορα αντιδρούν τα ιδρύματα στις αναφορές. Μόνο συνολικά νούμερα ανά ίδρυμα.</p>
      <IndexTable rows={rows} />

      <h2>Πώς υπολογίζεται</h2>
      <ul>
        <li><strong>Πρώτη ενέργεια:</strong> πόση ώρα πέρασε από την πρώτη αναφορά μέχρι το ίδρυμα να βάλει «Σε εξέλιξη» ή «Αποκαταστάθηκε».</li>
        <li><strong>Χωρίς καμία ενέργεια:</strong> τι ποσοστό των προβλημάτων δεν πήρε ποτέ απάντηση από το ίδρυμα.</li>
        <li><strong>Μέχρι το πράσινο:</strong> πόση ώρα έμεινε κίτρινο ή κόκκινο το σημείο.</li>
        <li><strong>Ξαναεμφανίστηκαν:</strong> προβλήματα που αναφέρθηκαν ξανά μέσα σε 14 ημέρες αφού το ίδρυμα δήλωσε ότι τα έλυσε.</li>
      </ul>

      {withdrawn.length > 0 && (
        <>
          <h2>Ιδρύματα που αποχώρησαν</h2>
          <ul>
            {withdrawn.map((w) => (
              <li key={w.id}>{w.short_name}: αποχώρησε στις {dateTime(w.withdrawn_at)}</li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

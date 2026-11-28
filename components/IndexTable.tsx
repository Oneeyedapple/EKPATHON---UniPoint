'use client';

import { useMemo, useState } from 'react';

export type IndexRow = {
  id: string;
  name: string;
  short_name: string;
  participating: boolean;
  places: number;
  open_problems: number;
  median_first_action_hours: number | null;
  pct_no_action: number | null;
  median_to_green_hours: number | null;
  pct_within_72h: number | null;
  reappeared: number;
};

type Key = keyof Omit<IndexRow, 'id' | 'participating' | 'name'>;

const COLS: { key: Key; label: string; better: 'low' | 'high' | null; fmt?: (v: number | null) => string }[] = [
  { key: 'short_name', label: 'Ίδρυμα', better: null },
  { key: 'places', label: 'Σημεία', better: null },
  { key: 'open_problems', label: 'Ανοιχτά προβλήματα', better: 'low' },
  { key: 'median_first_action_hours', label: 'Χρόνος πρώτης ενέργειας (διάμεσος)', better: 'low', fmt: (v) => (v == null ? '—' : `${v} ώρες`) },
  { key: 'pct_no_action', label: 'Χωρίς καμία ενέργεια', better: 'low', fmt: (v) => (v == null ? '—' : `${v}%`) },
  { key: 'median_to_green_hours', label: 'Χρόνος μέχρι το πράσινο (διάμεσος)', better: 'low', fmt: (v) => (v == null ? '—' : `${v} ώρες`) },
  { key: 'pct_within_72h', label: 'Λύθηκαν σε 72 ώρες', better: 'high', fmt: (v) => (v == null ? '—' : `${v}%`) },
  { key: 'reappeared', label: 'Ξαναεμφανίστηκαν', better: 'low' },
];

export function IndexTable({ rows }: { rows: IndexRow[] }) {
  const [sort, setSort] = useState<{ key: Key; dir: 'ascending' | 'descending' }>({
    key: 'median_first_action_hours',
    dir: 'ascending',
  });

  const sorted = useMemo(() => {
    const r = [...rows];
    r.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const c = typeof av === 'string' ? av.localeCompare(String(bv), 'el') : Number(av) - Number(bv);
      return sort.dir === 'ascending' ? c : -c;
    });
    return r;
  }, [rows, sort]);

  return (
    <div className="table-wrap" role="region" aria-labelledby="index-caption" tabIndex={0}>
      <table>
        <caption id="index-caption" className="sr-only">
          Δείκτης Ανταπόκρισης ανά ίδρυμα. Πατήστε μια επικεφαλίδα για ταξινόμηση.
        </caption>
        <thead>
          <tr>
            {COLS.map((c) => (
              <th key={c.key} scope="col" aria-sort={sort.key === c.key ? sort.dir : 'none'}>
                <button
                  type="button"
                  onClick={() =>
                    setSort((s) => ({
                      key: c.key,
                      dir: s.key === c.key && s.dir === 'ascending' ? 'descending' : 'ascending',
                    }))
                  }
                >
                  {c.label}
                  <span aria-hidden="true">
                    {sort.key === c.key ? (sort.dir === 'ascending' ? ' ▲' : ' ▼') : ''}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id}>
              {COLS.map((c) =>
                c.key === 'short_name' ? (
                  <th key={c.key} scope="row">
                    {r.short_name}
                    {!r.participating && <span className="hint"> (αποχώρησε)</span>}
                  </th>
                ) : (
                  <td key={c.key}>{c.fmt ? c.fmt(r[c.key] as number | null) : String(r[c.key] ?? '—')}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

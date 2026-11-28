'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QUICK_DETAILS } from '@/lib/text';

const MAX = 500;

export function DetailsForm({ code, category }: { code: string; category: string }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [details, setDetails] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  const idem = useRef<string>('');

  const tooLong = text.length > MAX;
  const nearLimit = text.length >= MAX - 50;

  function toggle(d: string) {
    setDetails((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (tooLong) {
      setError(`Έως ${MAX} χαρακτήρες (τώρα: ${text.length}).`);
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }
    const hp = (new FormData(e.currentTarget).get('website') as string) || '';
    setBusy(true);
    setError('');
    if (!idem.current) idem.current = crypto.randomUUID();
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, kind: 'problem', category, details, body: text, idempotencyKey: idem.current, website: hp }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'error');
      const r = data.held ? 'held' : data.duplicate ? 'dup' : 'ok';
      router.push(`/p/${code}/report/done?r=${r}&t=${Date.now()}`);
    } catch {
      setBusy(false);
      setError(
        !navigator.onLine
          ? 'Δεν υπάρχει σύνδεση. Η αναφορά δεν στάλθηκε ακόμη: πατήστε ξανά «Αποστολή» μόλις συνδεθείτε.'
          : 'Κάτι πήγε στραβά. Η αναφορά δεν χάθηκε: πατήστε ξανά «Αποστολή».',
      );
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {error && (
        <div ref={errorRef} tabIndex={-1} role="alert" className="emergency" style={{ borderColor: 'var(--red)' }}>
          <p className="error-text" style={{ margin: 0 }}>{error}</p>
        </div>
      )}

      <fieldset>
        <legend>Γρήγορες επιλογές</legend>
        {QUICK_DETAILS.map((d) => (
          <label key={d} className="check">
            <input type="checkbox" checked={details.includes(d)} onChange={() => toggle(d)} />
            {d}
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label htmlFor="body">Περιγραφή (προαιρετικό)</label>
        <p className="hint" id="body-hint">Το βλέπει μόνο το ίδρυμα. Μη γράφετε προσωπικά στοιχεία.</p>
        <textarea
          id="body"
          name="body"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-describedby={`body-hint${nearLimit ? ' body-count' : ''}`}
          aria-invalid={tooLong || undefined}
        />
        <p id="body-count" className={tooLong ? 'error-text' : 'hint'} aria-live={nearLimit ? 'polite' : 'off'}>
          {text.length} / {MAX} χαρακτήρες
        </p>
      </div>

      {/* Παγίδα για bots: κρυφό πεδίο που δεν δέχεται εστίαση και δεν διαβάζεται */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="website">Ιστότοπος</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
        {busy ? 'Αποστολή…' : 'Αποστολή'}
      </button>
    </form>
  );
}

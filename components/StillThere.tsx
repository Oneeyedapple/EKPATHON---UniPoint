'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Result = { ok: boolean; duplicate?: boolean; closed?: boolean; held?: boolean; error?: string };

export function StillThere({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const idem = useRef<string | null>(null);

  async function send(kind: 'still_broken' | 'works') {
    if (busy) return;
    setBusy(true);
    setMessage('');
    idem.current = idem.current ?? crypto.randomUUID();
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, kind, idempotencyKey: `${idem.current}-${kind}` }),
      });
      const data: Result = await res.json();
      if (!data.ok) throw new Error(data.error);
      setIsError(false);
      if (data.duplicate) setMessage('Το έχετε ήδη αναφέρει. Ευχαριστούμε!');
      else if (kind === 'works' && data.closed) setMessage('Ευχαριστούμε! Το σημείο είναι ξανά πράσινο.');
      else if (kind === 'works') setMessage('Ευχαριστούμε! Όταν το πουν 3 άτομα, το σημείο γίνεται πράσινο.');
      else if (data.held) setMessage('Ευχαριστούμε! Η αναφορά θα ελεγχθεί πρώτα από την ομάδα μας.');
      else setMessage('Ευχαριστούμε! Προστέθηκε στην αναφορά.');
      router.refresh();
    } catch (e) {
      setIsError(true);
      setMessage(
        !navigator.onLine
          ? 'Δεν υπάρχει σύνδεση. Δοκιμάστε ξανά μόλις συνδεθείτε.'
          : 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.',
      );
      idem.current = null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="still-title">
      <h2 id="still-title">Ισχύει ακόμη;</h2>
      <div className="btn-stack">
        <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => send('still_broken')}>
          Ναι, υπάρχει πρόβλημα
        </button>
        <button type="button" className="btn btn-lg" disabled={busy} onClick={() => send('works')}>
          Όχι, λειτουργεί
        </button>
      </div>
      <p role="status" className={isError ? 'error-text' : undefined}>{message}</p>
      <p>
        <Link href={`/p/${code}/report`}>Άλλο πρόβλημα</Link>
      </p>
    </section>
  );
}

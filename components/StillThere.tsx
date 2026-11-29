'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Result = { ok: boolean; duplicate?: boolean; closed?: boolean; held?: boolean; noop?: boolean; error?: string };

export function StillThere({ code, roomHasProblem }: { code: string; roomHasProblem?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const idem = useRef<string | null>(null);
  const isRoom = roomHasProblem !== undefined;

  async function send(kind: 'still_broken' | 'works') {
    if (busy) return;
    if (roomHasProblem === false && kind === 'works') {
      setIsError(false);
      setMessage('Ευχαριστούμε για την επιβεβαίωση.');
      return;
    }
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
      else if (kind === 'works' && data.noop) setMessage('Ευχαριστούμε για την επιβεβαίωση.');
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
      <h2 id="still-title">{isRoom ? 'Είναι προσβάσιμη η αίθουσα;' : 'Ισχύει ακόμη;'}</h2>
      <div className="btn-stack">
        {isRoom && (
          <button type="button" className="btn btn-lg" aria-describedby="still-title" disabled={busy} onClick={() => send('works')}>Ναι</button>
        )}
        {roomHasProblem === false ? (
          <Link className="btn btn-primary btn-lg" href={`/p/${code}/report`} aria-describedby="still-title">Όχι</Link>
        ) : (
          <button type="button" className="btn btn-primary btn-lg" aria-describedby="still-title" disabled={busy} onClick={() => send('still_broken')}>
            {isRoom ? 'Όχι' : 'Ναι, υπάρχει πρόβλημα'}
          </button>
        )}
        {!isRoom && (
          <button type="button" className="btn btn-lg" aria-describedby="still-title" disabled={busy} onClick={() => send('works')}>
            Όχι, λειτουργεί
          </button>
        )}
      </div>
      <p role="status" className={isError ? 'error-text' : undefined}>{message}</p>
      {roomHasProblem !== false && (
        <p><Link href={`/p/${code}/report`}>Άλλο πρόβλημα</Link></p>
      )}
    </section>
  );
}

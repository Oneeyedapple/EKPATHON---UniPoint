'use client';

import Link from 'next/link';
import { useState } from 'react';
import { QR_PROBLEMS } from '@/lib/text';

export function QrProblemForm({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  async function send(problem: string) {
    setState('busy');
    try {
      const res = await fetch('/api/qr-reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, problem }),
      });
      const data = await res.json();
      setState(data.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  }

  if (state === 'done') {
    return (
      <div role="status">
        <p><strong>Ευχαριστούμε!</strong> Θα αντικαταστήσουμε το QR.</p>
        <p>
          Αν υπάρχει και πρόβλημα προσβασιμότητας, <Link href={`/p/${code}/report`}>αναφέρετέ το εδώ</Link>.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="btn-stack" role="group" aria-label="Τι συμβαίνει με το QR;">
        {QR_PROBLEMS.map((p) => (
          <button key={p.id} type="button" className="btn btn-lg" disabled={state === 'busy'} onClick={() => send(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <p role="status" className="error-text">
        {state === 'error' ? 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.' : ''}
      </p>
    </>
  );
}

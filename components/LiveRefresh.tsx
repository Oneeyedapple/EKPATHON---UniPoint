'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { announce } from './FocusHeading';

const LEVEL_TEXT = ['χωρίς αναφερόμενο πρόβλημα', 'αναφέρθηκε πρόβλημα', 'πολλές αναφορές προβλήματος'];

/**
 * Ακούει αλλαγές στα σημεία (Supabase Realtime) και ανανεώνει τη σελίδα χωρίς reload.
 * Ανακοινώνει ήπια την αλλαγή, χωρίς να μετακινεί την εστίαση.
 */
export function LiveRefresh({ placeId, names }: { placeId?: string; names?: Record<string, string> }) {
  const router = useRouter();
  const namesRef = useRef(names);
  namesRef.current = names;

  useEffect(() => {
    const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
    if (!raw || !key) return;
    let url: string;
    try {
      url = new URL(raw).origin;
    } catch {
      return;
    }
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    let timer: number | undefined;
    const channel = supabase
      .channel(`places-${placeId ?? 'all'}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'places',
          ...(placeId ? { filter: `id=eq.${placeId}` } : {}),
        },
        (payload) => {
          const row = payload.new as { id: string; name: string; level: number };
          const old = payload.old as { level?: number };
          if (old.level === undefined || old.level !== row.level) {
            const name = namesRef.current?.[row.id] ?? row.name ?? 'Σημείο';
            announce(`Ενημέρωση: ${name}, ${LEVEL_TEXT[row.level] ?? ''}.`);
          }
          window.clearTimeout(timer);
          timer = window.setTimeout(() => router.refresh(), 250);
        },
      )
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [placeId, router]);

  return null;
}

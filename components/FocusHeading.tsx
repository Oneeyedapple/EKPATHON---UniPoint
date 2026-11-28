'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Σε κάθε αλλαγή σελίδας η εστίαση πηγαίνει στην επικεφαλίδα (h1) της νέας σελίδας. */
export function FocusHeading() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h1 = document.querySelector<HTMLHeadingElement>('main h1');
    if (h1) {
      h1.setAttribute('tabindex', '-1');
      h1.focus();
    }
  }, [pathname]);
  return null;
}

/** Ανακοίνωση σε αναγνώστες οθόνης μέσω της κοινής περιοχής aria-live. */
export function announce(message: string) {
  const el = document.getElementById('live-region');
  if (!el) return;
  el.textContent = '';
  window.setTimeout(() => {
    el.textContent = message;
  }, 50);
}

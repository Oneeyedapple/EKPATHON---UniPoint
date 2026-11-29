'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { IconHelp, IconIndex, IconList, IconMap, IconReport } from './Icons';

const TABS = [
  { href: '/', label: 'Αναφορά', Icon: IconReport, match: (p: string) => p === '/' || p.startsWith('/i/') || p.startsWith('/p/') },
  { href: '/map', label: 'Χάρτης', Icon: IconMap, match: (p: string) => p.startsWith('/map') },
  { href: '/list', label: 'Λίστα', Icon: IconList, match: (p: string) => p.startsWith('/list') },
  { href: '/deiktis', label: 'Δείκτης', Icon: IconIndex, match: (p: string) => p.startsWith('/deiktis') },
  { href: '/help', label: 'Βοήθεια', Icon: IconHelp, match: (p: string) => ['/help', '/accessibility', '/privacy'].some((x) => p.startsWith(x)) },
];

export function TabBar() {
  const pathname = usePathname() ?? '/';
  const visible = !['/staff', '/ops', '/a/'].some((prefix) => pathname.startsWith(prefix));
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !visible) return;
    const adjustPadding = () => {
      document.documentElement.style.setProperty('--fixed-nav-height',
        getComputedStyle(nav).position === 'fixed' ? `${nav.offsetHeight}px` : '0px');
    };
    const size = new ResizeObserver(adjustPadding);
    size.observe(nav);
    adjustPadding();

    let frame = 0;
    const revealFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.closest('main, .site-footer')) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== target || getComputedStyle(nav).position !== 'fixed') return;
        if (target.getBoundingClientRect().bottom + 6 > nav.getBoundingClientRect().top) {
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        }
      });
    };
    document.addEventListener('focusin', revealFocus);
    window.addEventListener('resize', adjustPadding);
    return () => {
      size.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener('focusin', revealFocus);
      window.removeEventListener('resize', adjustPadding);
      document.documentElement.style.removeProperty('--fixed-nav-height');
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <nav ref={navRef} className="tabbar" aria-label="Κύρια πλοήγηση">
      <ul>
        {TABS.map(({ href, label, Icon, match }) => (
          <li key={href}>
            <Link href={href} aria-current={match(pathname) ? 'page' : undefined}>
              <Icon />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  if (pathname.startsWith('/staff') || pathname.startsWith('/ops') || pathname.startsWith('/a/')) return null;
  return (
    <nav className="tabbar" aria-label="Κύρια πλοήγηση">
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

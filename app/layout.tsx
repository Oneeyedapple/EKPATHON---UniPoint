import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import '@fontsource-variable/inter';
import './globals.css';
import { AccessibilityPanel, PREFS_BOOT_SCRIPT } from '@/components/AccessibilityPanel';
import { TabBar } from '@/components/TabBar';
import { FocusHeading } from '@/components/FocusHeading';

export const metadata: Metadata = {
  title: { default: 'UniPoint', template: '%s · UniPoint' },
  description: 'Αναφέρετε προβλήματα προσβασιμότητας στα πανεπιστήμια σε 3 πατήματα.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1d4ed8',
};

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_BOOT_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Μετάβαση στο περιεχόμενο</a>
        {DEMO && (
          <div className="demo-banner" role="note">
            Δεδομένα επίδειξης: τα συμβάντα και ο Δείκτης δεν είναι πραγματικά.
          </div>
        )}
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">U</span>
            <span>UniPoint</span>
          </Link>
          <span className="spacer" />
          <AccessibilityPanel />
        </header>
        <TabBar />
        <div id="main" tabIndex={-1}>{children}</div>
        <footer className="site-footer">
          <ul>
            <li><Link href="/accessibility">Δήλωση προσβασιμότητας</Link></li>
            <li><Link href="/privacy">Απόρρητο</Link></li>
            <li><Link href="/help">Βοήθεια</Link></li>
            <li><Link href="/staff">Για το προσωπικό</Link></li>
          </ul>
        </footer>
        <div id="live-region" className="sr-only" aria-live="polite" aria-atomic="true" />
        <FocusHeading />
      </body>
    </html>
  );
}

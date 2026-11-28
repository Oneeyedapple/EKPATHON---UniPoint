import Link from 'next/link';

const ITEMS = [
  { href: '/staff', label: 'Συμβάντα', key: 'incidents' },
  { href: '/staff/places', label: 'Σημεία και QR', key: 'places' },
  { href: '/ops/inbox', label: 'Εισερχόμενα επίδειξης', key: 'inbox' },
  { href: '/ops', label: 'Ομάδα UniPoint', key: 'ops' },
];

export function StaffNav({ current }: { current: string }) {
  return (
    <nav aria-label="Πλοήγηση προσωπικού" className="no-print" style={{ marginBottom: '1rem' }}>
      <ul className="btn-row" style={{ listStyle: 'none', padding: 0 }}>
        {ITEMS.map((it) => (
          <li key={it.key}>
            <Link className={`btn${current === it.key ? ' btn-primary' : ''}`} href={it.href} aria-current={current === it.key ? 'page' : undefined}>
              {it.label}
            </Link>
          </li>
        ))}
        <li>
          <form action="/api/staff/logout" method="post">
            <button className="btn" type="submit">Αποσύνδεση</button>
          </form>
        </li>
      </ul>
    </nav>
  );
}

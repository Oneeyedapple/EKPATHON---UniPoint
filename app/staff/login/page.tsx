export const metadata = { title: 'Σύνδεση προσωπικού' };

export default async function StaffLogin({ searchParams }: { searchParams: Promise<{ next?: string; e?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/staff';
  return (
    <main>
      <h1>Σύνδεση προσωπικού</h1>
      <p>Για το demo υπάρχει ένας κοινός κωδικός επίδειξης.</p>
      {sp.e && (
        <div role="alert" className="emergency">
          <p className="error-text" style={{ margin: 0 }}>Λάθος κωδικός. Δοκιμάστε ξανά.</p>
        </div>
      )}
      <form action="/api/staff/login" method="post">
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label htmlFor="password">Κωδικός επίδειξης</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={sp.e ? true : undefined}
          />
        </div>
        <button className="btn btn-primary btn-lg" type="submit">Σύνδεση</button>
      </form>
    </main>
  );
}

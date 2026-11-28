export function EmergencyShort() {
  return (
    <aside className="emergency" aria-label="Έκτακτη ανάγκη">
      <p>
        <strong>Κινδυνεύει κάποιος ή είστε εγκλωβισμένοι;</strong> Καλέστε{' '}
        <a href="tel:112">112</a>.
      </p>
    </aside>
  );
}

export function EmergencyElevator({ porterPhone }: { porterPhone: string | null }) {
  return (
    <aside className="emergency" aria-labelledby="emergency-title">
      <h2 id="emergency-title" style={{ marginTop: 0, fontSize: '1.15rem' }}>Είστε εγκλωβισμένοι;</h2>
      <p>Πατήστε το κουμπί κινδύνου του θαλάμου και καλέστε βοήθεια. Το UniPoint δεν είναι υπηρεσία έκτακτης ανάγκης.</p>
      <div className="btn-row">
        <a className="btn" href="tel:112">Κλήση 112</a>
        <a className="btn" href="tel:199">Κλήση 199 (Πυροσβεστική)</a>
        {porterPhone && (
          <a className="btn" href={`tel:${porterPhone.replace(/\s/g, '')}`}>Κλήση θυρωρείου</a>
        )}
      </div>
    </aside>
  );
}

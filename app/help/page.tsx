import Link from 'next/link';
import { StatusBadge } from '@/components/StatusBadge';

export const metadata = { title: 'Βοήθεια' };

export default function HelpPage() {
  return (
    <main>
      <h1>Βοήθεια</h1>

      <h2>Πώς λειτουργεί</h2>
      <ol>
        <li>Βρίσκεις το σημείο: σαρώνεις το QR ή το επιλέγεις από τη λίστα.</li>
        <li>Αναφέρεις το πρόβλημα σε 3 πατήματα.</li>
        <li>Όταν διορθωθεί, το σημείο γίνεται πράσινο.</li>
      </ol>

      <h2>Τι σημαίνει κάθε χρώμα</h2>
      <ul className="plain-list">
        <li className="card"><StatusBadge level={0} /><p className="hint" style={{ margin: '0.4rem 0 0' }}>Κανείς δεν έχει αναφέρει πρόβλημα.</p></li>
        <li className="card"><StatusBadge level={1} /><p className="hint" style={{ margin: '0.4rem 0 0' }}>Ένα άτομο ανέφερε πρόβλημα.</p></li>
        <li className="card"><StatusBadge level={2} /><p className="hint" style={{ margin: '0.4rem 0 0' }}>Πρόβλημα από δύο ή περισσότερα άτομα.</p></li>
      </ul>
      <p>
        Ένα σημείο ξαναγίνεται πράσινο όταν το ίδρυμα δηλώσει ότι το διόρθωσε ή όταν 3 άτομα πουν «Όχι, λειτουργεί».
      </p>

      <h2>Έκτακτη ανάγκη</h2>
      <p>
        Το UniPoint δεν είναι υπηρεσία έκτακτης ανάγκης. Αν κινδυνεύει κάποιος ή είστε εγκλωβισμένοι, καλέστε{' '}
        <a href="tel:112">112</a> ή, για πυρκαγιά, <a href="tel:199">199</a>.
      </p>

      <h2>Συχνές ερωτήσεις</h2>
      <details>
        <summary>Ποιος βλέπει την αναφορά μου;</summary>
        <p>Όλοι βλέπουν μόνο το χρώμα του σημείου. Το κείμενο που γράφετε το βλέπει μόνο το ίδρυμα.</p>
      </details>
      <details>
        <summary>Γιατί δεν ζητάτε λογαριασμό;</summary>
        <p>Για να μπορεί ο καθένας να αναφέρει γρήγορα, χωρίς να δώσει στοιχεία.</p>
      </details>
      <details>
        <summary>Τι κάνω αν το QR δεν δουλεύει;</summary>
        <p>Βρείτε το σημείο από την <Link href="/">αρχική</Link> και πατήστε «Το QR είναι χαλασμένο».</p>
      </details>

      <h2>Επικοινωνία</h2>
      <p>Ομάδα UniPoint, ΕΚΠΑΘΟΝ 2026.</p>
    </main>
  );
}

import type { PlaceFull } from '@/lib/data';
import { KIND_LABEL } from '@/lib/text';
import { KindIcon } from './Icons';

/**
 * Το σημείο στο οποίο αναφέρεται ο χρήστης, πάντα ορατό στη ροή αναφοράς,
 * ώστε να μη μπερδεύεται ανάμεσα σε πολλές ράμπες ή ανελκυστήρες του ίδιου κτιρίου.
 */
export function PlaceSummary({ place, label = 'Αναφέρετε για', id }: { place: PlaceFull; label?: string; id?: string }) {
  return (
    <section className="place-summary" aria-label={`${label}: ${place.name}`}>
      <KindIcon kind={place.kind} />
      <div id={id}>
        <p className="ps-label">{label}</p>
        <p className="ps-name">{place.name}</p>
        {place.location_hint && <p className="ps-hint">{place.location_hint}</p>}
        <p className="ps-meta">
          {KIND_LABEL[place.kind]} · {place.floor} · {place.building.name} · {place.institution.short_name}
        </p>
        <p className="ps-code">Κωδικός: {place.code}</p>
      </div>
    </section>
  );
}

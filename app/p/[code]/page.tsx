import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPlaceFull } from '@/lib/data';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { StatusBadge } from '@/components/StatusBadge';
import { EmergencyElevator, EmergencyShort } from '@/components/Emergency';
import { LiveRefresh } from '@/components/LiveRefresh';
import { StillThere } from '@/components/StillThere';
import { isElevatorLike, KIND_LABEL } from '@/lib/text';
import { ago, clock, dateTime } from '@/lib/time';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const place = await getPlaceFull((await params).code);
  return { title: place?.name ?? 'Σημείο' };
}

export default async function PlacePage({ params }: Props) {
  const place = await getPlaceFull((await params).code);
  if (!place) notFound();
  const { building, institution } = place;

  return (
    <main>
      <LiveRefresh placeId={place.id} names={{ [place.id]: place.name }} />
      <Breadcrumbs
        items={[
          { href: '/', label: 'Αρχική' },
          { href: `/i/${institution.slug}`, label: institution.short_name },
          { href: `/i/${institution.slug}/${building.slug}`, label: building.name },
          { label: place.name },
        ]}
      />
      <h1>{place.name}</h1>
      {place.location_hint && <p className="time-line" style={{ margin: '0 0 0.25rem' }}>{place.location_hint}</p>}
      <p className="subtitle">
        {institution.short_name} · {building.name} · {place.floor} · {KIND_LABEL[place.kind]}
      </p>

      {isElevatorLike(place.kind) ? <EmergencyElevator porterPhone={building.porter_phone} /> : null}

      <section className="status-card" aria-labelledby="status-title">
        <h2 id="status-title" className="sr-only">Κατάσταση</h2>
        <StatusBadge level={place.level} large />
        {place.level > 0 && place.last_report_at && (
          <p className="meta">
            Τελευταία αναφορά: {ago(place.last_report_at)} ({clock(place.last_report_at)})
          </p>
        )}
        {place.level > 0 && place.notified_at && <p>Το ίδρυμα ενημερώθηκε.</p>}
        {place.level > 0 && place.works_votes > 0 && (
          <p className="meta">
            {place.works_votes} από 3 άτομα είπαν ότι λειτουργεί.
          </p>
        )}
      </section>

      {!institution.participating ? (
        <p className="notice">
          Το {institution.short_name} αποχώρησε από το UniPoint στις {dateTime(institution.withdrawn_at)}.
        </p>
      ) : place.code === 'EKPA-DI-AMPH' ? (
        <StillThere code={place.code} roomHasProblem={place.level > 0} />
      ) : place.level === 0 ? (
        <div className="btn-stack">
          <Link className="btn btn-primary btn-lg btn-block" href={`/p/${place.code}/report`}>
            Αναφορά προβλήματος
          </Link>
        </div>
      ) : (
        <StillThere code={place.code} />
      )}

      {!isElevatorLike(place.kind) && <EmergencyShort />}

      <p>
        <Link href={`/p/${place.code}/qr`}>Το QR είναι χαλασμένο</Link>
      </p>
      <p className="hint">Κωδικός σημείου: {place.code}</p>
    </main>
  );
}

// Αλλαγές επίσημης κατάστασης και σημείωσης (από τον πίνακα του προσωπικού,
// από τη σελίδα ενέργειας του email, ή από την ομάδα). Κάθε αλλαγή γράφεται στο incident_events.
import { CLOSING_STATUSES, CONFIRMED_STATUSES } from '@unipoint/shared/constants';
import { canTransition } from '@unipoint/shared/status';
import { HttpError } from '../middleware/http.js';

/**
 * @param {import('pg').PoolClient} client  συναλλαγή (με ή χωρίς πεδίο ιδρύματος)
 * @param {string} incidentId
 * @param {{status?:string, publicNote?:string|null, eta?:string|null}} change
 * @param {{type:'staff'|'email'|'ops', id?:string, role:string}} actor
 */
export async function updateIncident(client, incidentId, change, actor) {
  const { rows } = await client.query('SELECT * FROM incidents WHERE id = $1 FOR UPDATE', [incidentId]);
  const inc = rows[0];
  if (!inc) throw new HttpError(404, 'errors.notFound');

  const events = [];
  const sets = [];
  const vals = [];
  const set = (col, val) => {
    vals.push(val);
    sets.push(`${col} = $${vals.length}`);
  };

  if (change.status !== undefined && change.status !== inc.official_status) {
    const to = change.status;
    if (!canTransition(actor.role, inc.official_status, to)) {
      throw new HttpError(409, 'errors.transitionNotAllowed');
    }
    set('official_status', to);
    // Πρώτη ανταπόκριση: η πρώτη ενέργεια ανθρώπου του ιδρύματος (μετρά στον Δείκτη).
    if (!inc.first_response_at && actor.type !== 'ops') set('first_response_at', new Date());
    if (CONFIRMED_STATUSES.includes(to) && !inc.confirmed_at) set('confirmed_at', new Date());
    if (CLOSING_STATUSES.includes(to)) {
      set('closed_at', new Date());
      set('closed_reason', to);
      if (to === 'resolved') set('resolved_at', new Date());
    }
    if (to === 'recheck_requested' && inc.closed_at) {
      // Η ΜοΠρο ζητά επανέλεγχο σε κλειστό συμβάν: ξανανοίγει.
      const { rowCount } = await client.query(
        'SELECT 1 FROM incidents WHERE place_id = $1 AND closed_at IS NULL AND id <> $2',
        [inc.place_id, inc.id],
      );
      if (rowCount) throw new HttpError(409, 'errors.alreadyOpen');
      set('closed_at', null);
      set('closed_reason', null);
      set('resolved_at', null);
      sets.push('reopen_count = reopen_count + 1');
      events.push({ kind: 'reopen', status: to });
    } else {
      events.push({ kind: 'status', status: to, note: change.statusNote ?? null });
    }
  }

  if (change.publicNote !== undefined && (change.publicNote || null) !== inc.public_note) {
    set('public_note', change.publicNote || null);
    events.push({ kind: 'note', note: change.publicNote || null });
  }

  if (change.eta !== undefined && (change.eta || null) !== inc.eta) {
    set('eta', change.eta || null);
    events.push({ kind: 'eta', note: change.eta || null });
  }

  if (!sets.length) return { incident: inc, changed: false };

  vals.push(incidentId);
  const upd = await client.query(`UPDATE incidents SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
  for (const ev of events) {
    await client.query(
      `INSERT INTO incident_events (incident_id, institution_id, kind, status, actor_type, actor_id, actor_role, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [inc.id, inc.institution_id, ev.kind, ev.status ?? null, actor.type, actor.id ?? null, actor.role, ev.note ?? null],
    );
  }
  return { incident: upd.rows[0], changed: true };
}

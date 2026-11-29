// Μετατροπή γραμμών της βάσης σε JSON για το δημόσιο API.
// ΠΟΤΕ ιδιωτικά πεδία εδώ (κείμενα αναφορών, hashes, email παραληπτών).

export function publicPlace(r) {
  return {
    code: r.code,
    type: r.type,
    name: { el: r.name_el, en: r.name_en },
    lat: r.lat,
    lng: r.lng,
    qrStatus: r.qr_status,
    building: { slug: r.building_slug, name: { el: r.building_el, en: r.building_en }, dept: { el: r.dept_el, en: r.dept_en } },
    floor: r.floor_id ? { level: r.floor_level, name: { el: r.floor_el, en: r.floor_en } } : null,
    // Πού ακριβώς είναι (π.χ. «Προαύλιος χώρος»)· null όταν δεν έχει οριστεί.
    hint: r.hint_el ? { el: r.hint_el, en: r.hint_en || r.hint_el } : null,
    institution: {
      slug: r.institution_slug,
      short: { el: r.institution_short_el, en: r.institution_short_en },
      name: { el: r.institution_el, en: r.institution_en },
      active: r.institution_active && !r.institution_left_at,
      leftAt: r.institution_left_at,
    },
    porterPhone: r.porter_phone,
    level: r.level,
    incident: r.incident_id
      ? {
          id: r.incident_id,
          category: r.category,
          officialStatus: r.official_status,
          openedAt: r.opened_at,
          lastReportAt: r.last_report_at,
          sentAt: r.sent_at,
          confirmedAt: r.confirmed_at,
          reporters: r.reporters,
          publicNote: r.public_note,
          eta: r.eta,
        }
      : null,
  };
}

// Γεγονότα ιστορικού για το κοινό (χωρίς ποιος έκανε τι).
export function publicEvent(e) {
  return { at: e.at, kind: e.kind, status: e.status, note: e.kind === 'note' ? e.note : e.kind === 'eta' ? e.note : null };
}

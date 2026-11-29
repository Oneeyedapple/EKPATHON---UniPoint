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

// Συνεχόμενες επιβεβαιώσεις γίνονται ΜΙΑ γραμμή («4 επιβεβαιώσεις, 03:04–03:25»), ώστε το ιστορικό
// να δείχνει τα ορόσημα (αναφορά → στάλθηκε → απάντηση → αποκατάσταση) και όχι επαναλήψεις.
export function groupEvents(events) {
  const out = [];
  for (const e of events) {
    const last = out.at(-1);
    if (e.kind === 'confirm' && last?.kind === 'confirm') {
      last.count += 1;
      last.until = e.at;
    } else out.push(e.kind === 'confirm' ? { ...e, count: 1, until: e.at } : e);
  }
  return out;
}

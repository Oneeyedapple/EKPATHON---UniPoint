// Σήμα UniPoint: μπλε καρφίτσα χάρτη με λευκό κύκλο και πράσινο ✓ (το επίσημο logo, σε vector).
// ΕΝΑ σημείο για όλη την εφαρμογή: κεφαλίδα/υποσέλιδο (BrandMark.vue), pins «χωρίς πρόβλημα»
// στον χάρτη (PlacesMap.vue). Τα public/favicon.svg και public/icons/* βγαίνουν από τα ίδια σχήματα.
export const VIEWBOX = '0 0 120 152';
export const COLORS = { pin: '#1D4ED8', disc: '#FFFFFF', check: '#1E7B34' };

// Καρφίτσα: κύκλος r = 58.5 με εφαπτόμενες προς τη μύτη (60,151).
export const PIN = 'M60 151 L15 96.9 A58.5 58.5 0 1 1 105 96.9 Z';
export const DISC = { cx: 60, cy: 58, r: 35 };
export const CHECK = 'M39.5 58 L54.5 71.5 L81.5 45';
export const CHECK_WIDTH = 11;

// Το logo ως SVG, για L.divIcon στον χάρτη (ύψος σε px).
export function pinSvg({ height = 40 } = {}) {
  const w = Math.round((height * 120) / 152);
  return (
    `<svg viewBox="${VIEWBOX}" width="${w}" height="${height}" aria-hidden="true" focusable="false">` +
    `<path d="${PIN}" fill="${COLORS.pin}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>` +
    `<circle cx="${DISC.cx}" cy="${DISC.cy}" r="${DISC.r}" fill="${COLORS.disc}"/>` +
    `<path d="${CHECK}" fill="none" stroke="${COLORS.check}" stroke-width="${CHECK_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`
  );
}

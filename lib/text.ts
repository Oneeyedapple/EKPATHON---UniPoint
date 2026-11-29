// Όλα τα κείμενα κατάστασης και κατηγοριών σε ένα σημείο.

export type Level = 0 | 1 | 2;

export const LEVELS: Record<Level, { label: string; icon: string; color: string }> = {
  0: { label: 'Χωρίς αναφερόμενο πρόβλημα', icon: '✓', color: 'Πράσινο' },
  1: { label: 'Αναφέρθηκε πρόβλημα', icon: '!', color: 'Κίτρινο' },
  2: { label: 'Πολλές αναφορές προβλήματος', icon: '✕', color: 'Κόκκινο' },
};

export const CATEGORIES = [
  { id: 'elevator', label: 'Ανελκυστήρας', hint: 'Δεν λειτουργεί ή σταματά σε λάθος όροφο.' },
  { id: 'stairlift', label: 'Αναβατόριο σκάλας', hint: 'Δεν λειτουργεί ή είναι κλειδωμένο.' },
  { id: 'ramp', label: 'Ράμπα', hint: 'Λείπει, είναι χαλασμένη ή κλεισμένη.' },
  { id: 'toilet', label: 'Τουαλέτα', hint: 'Μη προσβάσιμη τουαλέτα ή χωρίς εξειδικευμένη τουαλέτα για ΑμεΑ.' },
  { id: 'room', label: 'Αίθουσα', hint: 'Η είσοδος ή ο χώρος δεν είναι προσβάσιμος.' },
  { id: 'escalator', label: 'Κυλιόμενη σκάλα', hint: 'Δεν λειτουργεί.' },
  { id: 'other', label: 'Άλλο', hint: 'Κάτι άλλο εμποδίζει την πρόσβαση.' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export function categoryLabel(id: string | null | undefined): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'Άλλο';
}

export const KIND_LABEL: Record<string, string> = {
  elevator: 'Ανελκυστήρας',
  stairlift: 'Αναβατόριο σκάλας',
  ramp: 'Ράμπα',
  toilet: 'Τουαλέτα',
  room: 'Αίθουσα',
  escalator: 'Κυλιόμενη σκάλα',
  other: 'Άλλο',
};

export const QUICK_DETAILS: Record<CategoryId, readonly string[]> = {
  elevator: [
    'Δεν λειτουργεί καθόλου',
    'Λειτουργεί με διακοπές',
    'Δεν σταματά στον σωστό όροφο',
    'Κάτι εμποδίζει την πρόσβαση',
  ],
  stairlift: [
    'Δεν λειτουργεί καθόλου',
    'Λειτουργεί με διακοπές',
    'Είναι κλειδωμένο',
    'Κάτι εμποδίζει την πρόσβαση',
  ],
  ramp: [
    'Δεν υπάρχει ράμπα',
    'Η ράμπα έχει ζημιά',
    'Κάτι εμποδίζει την πρόσβαση',
    'Η κλίση δυσκολεύει την πρόσβαση',
  ],
  toilet: [
    'Δεν υπάρχει προσβάσιμη τουαλέτα',
    'Η προσβάσιμη τουαλέτα είναι κλειδωμένη',
    'Κάτι εμποδίζει την πρόσβαση',
    'Υπάρχει βλάβη στον εξοπλισμό',
  ],
  room: [
    'Κάτι εμποδίζει την πρόσβαση',
    'Ο χώρος δεν είναι προσβάσιμος με αναπηρικό αμαξίδιο',
  ],
  escalator: [
    'Δεν λειτουργεί καθόλου',
    'Λειτουργεί με διακοπές',
    'Κάτι εμποδίζει την πρόσβαση',
  ],
  other: [],
};

export const QR_PROBLEMS = [
  { id: 'missing', label: 'Λείπει' },
  { id: 'damaged', label: 'Είναι χαλασμένο' },
  { id: 'unreadable', label: 'Δεν σαρώνεται' },
  { id: 'wrong', label: 'Οδηγεί αλλού' },
] as const;

export const INTERNAL_STATUS: Record<string, string> = {
  new: 'Νέο',
  notified: 'Ενημερώθηκε',
  in_progress: 'Σε εξέλιξη',
  resolved: 'Αποκαταστάθηκε',
};

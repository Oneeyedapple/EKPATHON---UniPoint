// Κείμενα των email (τα email πηγαίνουν σε υπηρεσίες ελληνικών ιδρυμάτων: ελληνικά).
// Τα κείμενα της διεπαφής ζουν στο frontend/src/i18n/*.json.
export const CATEGORY_EL = {
  elevator: 'Ανελκυστήρας',
  stairlift: 'Αναβατόριο σκάλας',
  ramp: 'Ράμπα',
  toilet: 'Τουαλέτα',
  room: 'Αίθουσα',
  escalator: 'Κυλιόμενη σκάλα',
  other: 'Άλλο',
};

export const LEVEL_EL = {
  0: 'Χωρίς αναφερόμενο πρόβλημα',
  1: 'Αναφέρθηκε πρόβλημα (1 άτομο)',
  2: 'Πολλές αναφορές',
  3: 'Επιβεβαιωμένο από το ίδρυμα',
};

export const STATUS_EL = {
  new: 'Νέο',
  received: 'Ελήφθη',
  seen: 'Το είδαμε',
  under_review: 'Υπό έλεγχο',
  tech_confirmed: 'Τεχνικά επιβεβαιωμένο',
  in_progress: 'Σε εξέλιξη',
  resolved: 'Αποκαταστάθηκε',
  not_found: 'Δεν διαπιστώθηκε',
  recheck_requested: 'Ζητήθηκε επανέλεγχος',
};

export const ACTION_EL = { seen: 'Το είδαμε', in_progress: 'Σε εξέλιξη', resolved: 'Αποκαταστάθηκε' };

export const QR_PROBLEM_EL = {
  damaged: 'Σκισμένο ή βρώμικο',
  unscannable: 'Δεν σκανάρεται',
  tampered: 'Μοιάζει αλλοιωμένο ή οδηγεί αλλού',
};

export const DETAIL_EL = {
  // Τρέχουσες επιλογές (ανά κατηγορία, όπως στο main).
  not_working: 'Δεν λειτουργεί καθόλου',
  intermittent: 'Λειτουργεί με διακοπές',
  wrong_floor: 'Δεν σταματά στον σωστό όροφο',
  blocked: 'Κάτι εμποδίζει την πρόσβαση',
  locked: 'Είναι κλειδωμένο',
  missing: 'Δεν υπάρχει ράμπα',
  damaged: 'Η ράμπα έχει ζημιά',
  too_steep: 'Η κλίση δυσκολεύει την πρόσβαση',
  no_accessible_toilet: 'Δεν υπάρχει προσβάσιμη τουαλέτα',
  toilet_locked: 'Η προσβάσιμη τουαλέτα είναι κλειδωμένη',
  equipment_fault: 'Υπάρχει βλάβη στον εξοπλισμό',
  not_wheelchair_accessible: 'Ο χώρος δεν είναι προσβάσιμος με αναπηρικό αμαξίδιο',
  // Παλαιότερες επιλογές (μόνο για να διαβάζονται σωστά παλιές αναφορές).
  not_arriving: 'Δεν έρχεται',
  door_stuck: 'Η πόρτα δεν ανοίγει/κλείνει',
  buttons: 'Χαλασμένα κουμπιά',
  no_key: 'Δεν βρέθηκε κλειδί',
  used_as_storage: 'Χρησιμοποιείται ως αποθήκη',
  no_grab_bars: 'Χωρίς χειρολαβές',
  door_too_narrow: 'Στενή πόρτα',
  steps_at_entrance: 'Σκαλοπάτι στην είσοδο',
  no_space: 'Δεν υπάρχει χώρος για αμαξίδιο',
  stopped: 'Σταματημένη',
};

export const FOOTER_EL =
  'Αυτό το email στάλθηκε επειδή η υπηρεσία σας είναι ορισμένη παραλήπτης από το ίδρυμα.';

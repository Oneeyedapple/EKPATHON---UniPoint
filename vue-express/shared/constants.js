// Κοινές σταθερές για frontend και backend. Τα ΚΕΙΜΕΝΑ δεν ζουν εδώ:
// ζουν στα frontend/src/i18n/el.json και en.json (κλειδί ανά id).

// Κατηγορίες προβλήματος (βήμα 2 της αναφοράς). Το id είναι και τιμή στη βάση.
export const CATEGORIES = ['elevator', 'stairlift', 'ramp', 'toilet', 'room', 'escalator', 'other'];

// Τύποι σημείου. Το «other» (π.χ. σκάλα) ήρθε με τα σημεία του Τμήματος Πληροφορικής (04).
export const PLACE_TYPES = ['elevator', 'stairlift', 'ramp', 'toilet', 'room', 'escalator', 'entrance', 'other'];

// Σημεία όπου δείχνουμε το πλαίσιο «Είστε εγκλωβισμένοι;».
export const ENTRAPMENT_TYPES = ['elevator', 'stairlift'];

// Γρήγορες επιλογές του βήματος 3 ανά κατηγορία (checkboxes). Ίδιες λίστες με το main
// (commit «Match report options to accessibility issue categories»): κάθε κατηγορία δείχνει
// μόνο ό,τι της ταιριάζει, και το «Άλλο» δεν έχει έτοιμες επιλογές αλλά υποχρεωτική περιγραφή.
// Ο server κρατά μόνο τις επιλογές της κατηγορίας που διαλέχτηκε (validation.js).
export const DETAIL_OPTIONS = {
  elevator: ['not_working', 'intermittent', 'wrong_floor', 'blocked'],
  stairlift: ['not_working', 'intermittent', 'locked', 'blocked'],
  ramp: ['missing', 'damaged', 'blocked', 'too_steep'],
  toilet: ['no_accessible_toilet', 'toilet_locked', 'blocked', 'equipment_fault'],
  room: ['blocked', 'not_wheelchair_accessible'],
  escalator: ['not_working', 'intermittent', 'blocked'],
  other: [],
};

// Κατηγορίες όπου η περιγραφή είναι υποχρεωτική.
export const TEXT_REQUIRED_CATEGORIES = ['other'];

// Επίσημες καταστάσεις (από το ίδρυμα).
export const OFFICIAL_STATUSES = [
  'new', // δεν έχει σταλεί ακόμη (πριν από την πρώτη σύνοψη)
  'received', // Ελήφθη: στάλθηκε στο ίδρυμα
  'seen', // Το είδαμε
  'under_review', // Υπό έλεγχο
  'tech_confirmed', // Τεχνικά επιβεβαιωμένο
  'in_progress', // Σε εξέλιξη
  'resolved', // Αποκαταστάθηκε
  'not_found', // Δεν διαπιστώθηκε
  'recheck_requested', // Ζητήθηκε επανέλεγχος
];

// Καταστάσεις που κλείνουν το συμβάν.
export const CLOSING_STATUSES = ['resolved', 'not_found'];

// Καταστάσεις που σημαίνουν «επιβεβαιωμένο από το ίδρυμα» (επίπεδο 3).
export const CONFIRMED_STATUSES = ['tech_confirmed', 'in_progress'];

// Ποιος ρόλος μπορεί να βάλει ποια κατάσταση.
export const ROLE_ACTIONS = {
  typa: ['seen', 'under_review', 'tech_confirmed', 'in_progress', 'resolved', 'not_found'],
  mopro: ['seen', 'recheck_requested'],
  inst_admin: ['seen', 'under_review', 'tech_confirmed', 'in_progress', 'resolved', 'not_found', 'recheck_requested'],
};

export const STAFF_ROLES = ['typa', 'mopro', 'inst_admin'];
export const ALL_ROLES = [...STAFF_ROLES, 'ops'];

// Ενέργειες που μπορούν να γίνουν από τα κουμπιά του email.
export const EMAIL_ACTIONS = ['seen', 'in_progress', 'resolved'];

// Επίπεδα κοινότητας.
export const COMMUNITY_LEVELS = [0, 1, 2, 3];

// Δήλωση χαλασμένου QR.
export const QR_PROBLEMS = ['missing', 'damaged', 'unscannable', 'tampered'];
export const QR_STATUSES = ['ok', 'reported', 'scheduled', 'replaced'];

// Είδη αναφοράς (POST /api/reports).
export const REPORT_KINDS = ['new', 'still_broken', 'works'];

// Όρια.
export const TEXT_MAX = 500;
export const TEXT_WARN_AT = 450; // ο μετρητής ανακοινώνεται μόνο κοντά στο όριο
export const DIGEST_MINUTES = 15;
export const ACTION_TOKEN_DAYS = 7;
export const AUTO_EXPIRE_HOURS = 72; // μία αναφορά χωρίς επιβεβαίωση → πράσινο μετά από 72 ώρες
export const REOPEN_WINDOW_DAYS = 7; // «Ακόμη δεν λειτουργεί» ξανανοίγει συμβάν που έκλεισε έως 7 ημέρες πριν

// Έκτακτη ανάγκη.
export const EMERGENCY = { general: '112', fire: '199' };

// Σχήματα Zod: η ίδια περιγραφή ελέγχει τη φόρμα στο κινητό και το POST στον server.
// Τα μηνύματα είναι ΚΛΕΙΔΙΑ μετάφρασης (errors.*), όχι κείμενα.
import { z } from 'zod';
import {
  CATEGORIES,
  REPORT_KINDS,
  TEXT_MAX,
  QR_PROBLEMS,
  OFFICIAL_STATUSES,
  QR_STATUSES,
  STAFF_ROLES,
  PLACE_TYPES,
  DETAIL_OPTIONS,
  TEXT_REQUIRED_CATEGORIES,
} from './constants.js';

export const placeCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,40}$/, 'errors.unknownPlace');

const text = z.string().trim().max(TEXT_MAX, 'errors.textTooLong').optional().default('');

export const reportSchema = z
  .object({
    placeCode,
    kind: z.enum(REPORT_KINDS),
    category: z.enum(CATEGORIES, { error: 'errors.noCategory' }).optional(),
    details: z.array(z.string().max(40)).max(10).optional().default([]),
    text,
    idempotencyKey: z.uuid(),
    hp: z.string().optional().default(''), // honeypot: άνθρωπος δεν το βλέπει, άρα μένει κενό
    turnstileToken: z.string().max(4096).optional(),
    skipChallenge: z.boolean().optional().default(false),
    // «Ίδιο πρόβλημα;»: ο χρήστης απάντησε ότι ΔΕΝ είναι το ίδιο με αυτό που μόλις διορθώθηκε.
    sameProblem: z.enum(['no']).optional(),
  })
  .refine((r) => r.kind !== 'new' || r.category, { message: 'errors.noCategory', path: ['category'] })
  // «Άλλο»: χωρίς έτοιμες επιλογές, άρα η περιγραφή είναι υποχρεωτική (όχι μόνο κενά).
  .refine((r) => r.kind !== 'new' || !TEXT_REQUIRED_CATEGORIES.includes(r.category) || r.text.length > 0, {
    message: 'errors.descriptionRequired',
    path: ['text'],
  })
  // Κρατάμε μόνο τις γρήγορες επιλογές που ανήκουν στην κατηγορία (χωρίς διπλότυπα).
  .transform((r) => ({
    ...r,
    details: [...new Set(r.details.filter((d) => (DETAIL_OPTIONS[r.category] ?? []).includes(d)))].slice(0, 6),
  }));

export const qrReportSchema = z.object({
  placeCode,
  problem: z.enum(QR_PROBLEMS, { error: 'errors.noQrProblem' }),
  text,
  idempotencyKey: z.uuid(),
  hp: z.string().optional().default(''),
});

export const loginSchema = z.object({
  email: z.email('errors.badEmail').trim().toLowerCase(),
  password: z.string().min(1, 'errors.required').max(200),
});

export const totpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'errors.badCode'),
});

export const incidentUpdateSchema = z
  .object({
    status: z.enum(OFFICIAL_STATUSES).optional(),
    publicNote: z.string().trim().max(TEXT_MAX, 'errors.textTooLong').nullable().optional(),
    eta: z.iso.date().nullable().optional(), // εκτιμώμενη αποκατάσταση (YYYY-MM-DD)
  })
  .refine((u) => u.status !== undefined || u.publicNote !== undefined || u.eta !== undefined, {
    message: 'errors.nothingToUpdate',
  });

export const actionConfirmSchema = z.object({
  note: z.string().trim().max(TEXT_MAX, 'errors.textTooLong').optional(),
  eta: z.iso.date().nullable().optional(),
});

export const routingSchema = z.object({
  category: z.enum(CATEGORIES),
  toEmails: z.array(z.email()).max(10),
  ccEmails: z.array(z.email()).max(10).default([]),
});

export const inviteSchema = z.object({
  email: z.email('errors.badEmail').trim().toLowerCase(),
  name: z.string().trim().min(1).max(120),
  role: z.enum(STAFF_ROLES),
});

export const qrStatusSchema = z.object({
  status: z.enum(QR_STATUSES).optional(),
  assignee: z.string().trim().max(120).nullable().optional(),
});

export const placeUpsertSchema = z.object({
  code: placeCode,
  buildingId: z.uuid(),
  floorId: z.uuid().nullable().optional(),
  nameEl: z.string().trim().min(1).max(200),
  nameEn: z.string().trim().min(1).max(200),
  type: z.enum(PLACE_TYPES),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
});

// Μετατρέπει ένα ZodError σε { πεδίο: κλειδί μετάφρασης } για την ErrorSummary.
export function fieldErrors(error) {
  const out = {};
  for (const issue of error.issues ?? []) {
    const key = issue.path.join('.') || '_';
    if (!out[key]) out[key] = issue.message?.startsWith('errors.') ? issue.message : 'errors.invalid';
  }
  return out;
}

// «Ακολουθήστε ένα σημείο». Email με διπλή επιβεβαίωση ή συνδρομή web push (endpoint + κλειδιά του browser).
export const FOLLOW_MODES = ['until_fixed', 'all'];
const b64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/).max(200);
export const followSchema = z
  .object({
    placeCode,
    channel: z.enum(['email', 'push']),
    mode: z.enum(FOLLOW_MODES).optional().default('all'),
    email: z.string().trim().toLowerCase().max(254, 'errors.badEmail').email('errors.badEmail').optional(),
    push: z
      .object({
        endpoint: z.url({ protocol: /^https$/ }).max(1000),
        keys: z.object({ p256dh: b64url, auth: b64url }),
      })
      .optional(),
    lang: z.enum(['el', 'en']).optional().default('el'),
    hp: z.string().optional().default(''),
  })
  .refine((f) => f.channel !== 'email' || f.email, { message: 'errors.emailRequired', path: ['email'] })
  .refine((f) => f.channel !== 'push' || f.push, { message: 'errors.pushUnavailable', path: ['push'] });

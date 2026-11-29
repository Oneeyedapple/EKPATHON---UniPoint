import { describe, it, expect } from 'vitest';
import { communityLevel, canTransition, businessHours, elapsed } from './status.js';
import { reportSchema, fieldErrors } from './validation.js';
import { DETAIL_OPTIONS } from './constants.js';

describe('communityLevel', () => {
  it('0 χωρίς ανοιχτό συμβάν', () => {
    expect(communityLevel(null)).toBe(0);
    expect(communityLevel({ open: false, reporters: 4, officialStatus: 'resolved' })).toBe(0);
  });
  it('1 για ένα άτομο, 2 για πολλά', () => {
    expect(communityLevel({ open: true, reporters: 1, officialStatus: 'new' })).toBe(1);
    expect(communityLevel({ open: true, reporters: 3, officialStatus: 'seen' })).toBe(2);
  });
  it('3 όταν το ίδρυμα επιβεβαιώσει', () => {
    expect(communityLevel({ open: true, reporters: 1, officialStatus: 'tech_confirmed' })).toBe(3);
    expect(communityLevel({ open: true, reporters: 1, officialStatus: 'in_progress' })).toBe(3);
  });
});

describe('canTransition', () => {
  it('η ΜοΠρο δεν κλείνει συμβάν', () => {
    expect(canTransition('mopro', 'seen', 'resolved')).toBe(false);
    expect(canTransition('typa', 'seen', 'resolved')).toBe(true);
  });
  it('κλειστό ξανανοίγει μόνο με επανέλεγχο', () => {
    expect(canTransition('typa', 'resolved', 'in_progress')).toBe(false);
    expect(canTransition('mopro', 'resolved', 'recheck_requested')).toBe(true);
  });
});

describe('businessHours', () => {
  it('μετρά μόνο Δευτ.–Παρ. 08–16 ώρα Αθήνας', () => {
    // Παρασκευή 27/11/2026 14:00 Αθήνα (12:00Z) → Δευτέρα 30/11 10:00 Αθήνα (08:00Z)
    expect(businessHours('2026-11-27T12:00:00Z', '2026-11-30T08:00:00Z')).toBe(4);
  });
});

describe('elapsed', () => {
  it('λεπτά, ώρες, ημέρες', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    expect(elapsed('2026-11-29T11:48:00Z', now)).toEqual({ value: 12, unit: 'minute' });
    expect(elapsed('2026-11-29T10:00:00Z', now)).toEqual({ value: 2, unit: 'hour' });
    expect(elapsed('2026-11-25T12:00:00Z', now)).toEqual({ value: 4, unit: 'day' });
  });
});

describe('reportSchema', () => {
  const base = { placeCode: 'ekpa-di-elv-a', kind: 'new', idempotencyKey: '7b0c1e9e-3f43-4b8a-9d61-0c3e0d1c2a11' };
  it('ζητά κατηγορία για νέα αναφορά', () => {
    const r = reportSchema.safeParse(base);
    expect(r.success).toBe(false);
    expect(fieldErrors(r.error).category).toBe('errors.noCategory');
  });
  it('κανονικοποιεί τον κωδικό και δέχεται έγκυρη αναφορά', () => {
    const r = reportSchema.safeParse({ ...base, category: 'elevator' });
    expect(r.success).toBe(true);
    expect(r.data.placeCode).toBe('EKPA-DI-ELV-A');
  });
  it('κόβει κείμενο πάνω από 500', () => {
    const r = reportSchema.safeParse({ ...base, category: 'ramp', text: 'α'.repeat(501) });
    expect(fieldErrors(r.error).text).toBe('errors.textTooLong');
  });
  it('η επιβεβαίωση δεν θέλει κατηγορία', () => {
    expect(reportSchema.safeParse({ ...base, kind: 'still_broken' }).success).toBe(true);
  });

  // Από το main (report-options.test.cjs): επιλογές ανά κατηγορία και υποχρεωτική περιγραφή στο «Άλλο».
  it('η αίθουσα προσφέρει εμπόδια πρόσβασης, όχι «λειτουργεί με διακοπές»', () => {
    expect(DETAIL_OPTIONS.room).toEqual(['blocked', 'not_wheelchair_accessible']);
    expect(DETAIL_OPTIONS.room).not.toContain('not_working');
    expect(DETAIL_OPTIONS.room).not.toContain('intermittent');
  });
  it('η κυλιόμενη σκάλα κρατά βλάβη, διακοπές και εμπόδιο', () => {
    expect(DETAIL_OPTIONS.escalator).toEqual(['not_working', 'intermittent', 'blocked']);
  });
  it('το «Άλλο» δεν έχει έτοιμες επιλογές', () => {
    expect(DETAIL_OPTIONS.other).toEqual([]);
  });
  it('ο server κρατά μόνο τις επιλογές της κατηγορίας', () => {
    const r = reportSchema.safeParse({ ...base, category: 'room', details: ['not_working', 'blocked', 'blocked'] });
    expect(r.success).toBe(true);
    expect(r.data.details).toEqual(['blocked']);
  });
  it('«Άλλο» μόνο με κενά απορρίπτεται με errors.descriptionRequired', () => {
    const r = reportSchema.safeParse({ ...base, category: 'other', text: '  \n ' });
    expect(r.success).toBe(false);
    expect(fieldErrors(r.error).text).toBe('errors.descriptionRequired');
  });
  it('«Άλλο» με περιγραφή περνά, χωρίς έτοιμες επιλογές', () => {
    const r = reportSchema.safeParse({ ...base, category: 'other', text: '  Κλειστή δίοδος δίπλα στην αίθουσα.  ', details: ['blocked'] });
    expect(r.success).toBe(true);
    expect(r.data.text).toBe('Κλειστή δίοδος δίπλα στην αίθουσα.');
    expect(r.data.details).toEqual([]);
  });
});

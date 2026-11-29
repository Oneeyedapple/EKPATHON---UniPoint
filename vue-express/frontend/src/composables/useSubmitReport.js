// Αποστολή αναφοράς από οποιοδήποτε βήμα: χειρίζεται offline ουρά, challenge, διπλότυπα
// και πάει στην οθόνη επιβεβαίωσης (δικό της URL).
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { post } from '@/api/client';
import { lp, t } from '@/i18n';
import { announce, uuid } from '@/composables/core';
import { enqueue } from '@/utils/offlineQueue';
import { clearDraft, setOutcome } from '@/utils/reportDraft';

export function useSubmitReport(code) {
  const router = useRouter();
  const sending = ref(false);
  const error = ref(null);

  async function submit(body) {
    if (sending.value) return; // διπλό πάτημα
    sending.value = true;
    error.value = null;
    announce(t('report.sending'));
    const payload = { placeCode: code(), idempotencyKey: body.idempotencyKey || uuid(), ...body };
    let outcome;
    try {
      const { data, status } = await post('/reports', payload);
      if (status === 202 && data.challenge) {
        outcome = { status: 'challenge', siteKey: data.siteKey, payload };
      } else if (data.duplicate) {
        outcome = { status: 'duplicate', incidentId: data.incidentId };
      } else {
        outcome = { status: data.status, incidentId: data.incidentId };
      }
    } catch (err) {
      if (err.offline) {
        await enqueue('/reports', payload);
        outcome = { status: 'queued' };
      } else if (err.status >= 500) {
        // «Η αναφορά σας δεν χάθηκε»: την κρατάμε για αυτόματη επανάληψη.
        await enqueue('/reports', payload);
        error.value = err;
        announce(t('errors.server'), 'assertive');
        sending.value = false;
        return;
      } else {
        error.value = err;
        // «Ίδιο πρόβλημα;»: η σελίδα δείχνει την ερώτηση και μεταφέρει εκεί την εστίαση (όχι σαν σφάλμα).
        if (err.code !== 'errors.sameProblem') announce(t(err.code, { n: payload.text?.length ?? 0 }), 'assertive');
        sending.value = false;
        return;
      }
    }
    if (outcome.status !== 'challenge') clearDraft(code());
    setOutcome(code(), { ...outcome, kind: body.kind });
    sending.value = false;
    router.push(lp(`/p/${code()}/report/done`));
  }

  return { submit, sending, error };
}

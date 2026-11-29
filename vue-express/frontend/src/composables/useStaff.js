// Ο συνδεδεμένος χρήστης του προσωπικού (ή της ομάδας).
import { reactive } from 'vue';
import { get, post } from '@/api/client';

export const staff = reactive({ me: null, loaded: false });

export async function loadMe() {
  try {
    staff.me = await get('/staff/me');
  } catch {
    staff.me = null;
  }
  staff.loaded = true;
  return staff.me;
}

export async function logout() {
  await post('/staff/logout').catch(() => {});
  staff.me = null;
}

export const isReady = () => staff.me && (!staff.me.mfaRequired || staff.me.mfaOk);

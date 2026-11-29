// Σύνθεση ομιλίας του browser (Web Speech API): δωρεάν, χωρίς εξωτερική υπηρεσία.
// Χρησιμοποιείται από την «Ανάγνωση σελίδας» και τον «Αναγνώστη οθόνης» (ανάγνωση κατά την εστίαση).
import { ref } from 'vue';
import { locale } from '@/i18n';
import { a11y } from '@/composables/useA11ySettings';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const voice = ref(null);
export const speaking = ref(false);
export const paused = ref(false);

export function refreshVoices() {
  if (!synth) return;
  const lang = locale.value === 'en' ? 'en' : 'el';
  voice.value = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith(lang)) ?? null;
}
if (synth) {
  refreshVoices();
  synth.addEventListener?.('voiceschanged', refreshVoices);
}

export function speak(text, { queue = false } = {}) {
  if (!synth || !voice.value || !text) return;
  if (!queue) synth.cancel();
  // Μερικοί browsers κόβουν μεγάλα κείμενα: χωρίζουμε σε προτάσεις.
  const parts = String(text)
    .split(/(?<=[.;!?·])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p);
    u.voice = voice.value;
    u.lang = voice.value.lang;
    u.rate = Number(a11y.speechRate) || 1;
    if (i === parts.length - 1) u.onend = () => (speaking.value = false);
    synth.speak(u);
  });
  speaking.value = true;
  paused.value = false;
}

export function togglePause() {
  if (!synth) return;
  if (paused.value) synth.resume();
  else synth.pause();
  paused.value = !paused.value;
}

export function stopSpeech() {
  synth?.cancel();
  speaking.value = false;
  paused.value = false;
}

export const speechSupported = () => Boolean(synth && voice.value);

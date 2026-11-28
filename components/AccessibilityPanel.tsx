'use client';

import { useEffect, useRef, useState } from 'react';
import { IconA11y } from './Icons';

type Prefs = {
  text: '100' | '125' | '150' | '200';
  theme: 'system' | 'light' | 'dark' | 'contrast';
  font: 'inter' | 'dyslexic' | 'system';
  spacing: boolean;
  underline: boolean;
  motion: boolean;
  listonly: boolean;
};

const DEFAULTS: Prefs = {
  text: '100',
  theme: 'system',
  font: 'inter',
  spacing: false,
  underline: false,
  motion: false,
  listonly: false,
};

export const PREFS_KEY = 'unipoint-a11y';

/** Τρέχει στο <head> πριν σχεδιαστεί η σελίδα, ώστε να μην αναβοσβήνουν χρώματα. */
export const PREFS_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('${PREFS_KEY}')||'{}');var r=document.documentElement;if(p.text&&p.text!=='100')r.dataset.text=p.text;if(p.theme&&p.theme!=='system')r.dataset.theme=p.theme;if(p.font&&p.font!=='inter')r.dataset.font=p.font;if(p.spacing)r.dataset.spacing='on';if(p.underline)r.dataset.underline='on';if(p.motion)r.dataset.motion='reduce';if(p.listonly)r.dataset.listonly='on';}catch(e){}})();`;

function apply(p: Prefs) {
  const r = document.documentElement;
  const set = (k: string, v: string | null) => (v ? r.setAttribute(`data-${k}`, v) : r.removeAttribute(`data-${k}`));
  set('text', p.text === '100' ? null : p.text);
  set('theme', p.theme === 'system' ? null : p.theme);
  set('font', p.font === 'inter' ? null : p.font);
  set('spacing', p.spacing ? 'on' : null);
  set('underline', p.underline ? 'on' : null);
  set('motion', p.motion ? 'reduce' : null);
  set('listonly', p.listonly ? 'on' : null);
}

function load(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function AccessibilityPanel() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [speaking, setSpeaking] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => {
    setPrefs(load());
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const check = () => {
        const voices = window.speechSynthesis.getVoices();
        setCanSpeak(voices.length === 0 || voices.some((v) => v.lang.toLowerCase().startsWith('el')));
      };
      check();
      window.speechSynthesis.onvoiceschanged = check;
    }
  }, []);

  function update<K extends keyof Prefs>(key: K, value: Prefs[K]) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    apply(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* ιδιωτική περιήγηση: οι ρυθμίσεις ισχύουν μόνο σε αυτή τη σελίδα */
    }
  }

  function reset() {
    setPrefs(DEFAULTS);
    apply(DEFAULTS);
    try {
      localStorage.removeItem(PREFS_KEY);
    } catch {}
  }

  function open() {
    dialogRef.current?.showModal();
  }
  function close() {
    dialogRef.current?.close();
  }

  function readAloud() {
    const synth = window.speechSynthesis;
    if (speaking === 'speaking') {
      synth.pause();
      setSpeaking('paused');
      return;
    }
    if (speaking === 'paused') {
      synth.resume();
      setSpeaking('speaking');
      return;
    }
    const main = document.querySelector('main');
    if (!main) return;
    const u = new SpeechSynthesisUtterance(main.innerText);
    u.lang = 'el-GR';
    const el = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('el'));
    if (el) u.voice = el;
    u.onend = () => setSpeaking('idle');
    synth.cancel();
    synth.speak(u);
    setSpeaking('speaking');
    close();
  }
  function stopReading() {
    window.speechSynthesis.cancel();
    setSpeaking('idle');
  }

  const radio = <K extends 'text' | 'theme' | 'font'>(key: K, value: Prefs[K], label: string) => (
    <label>
      <input type="radio" name={`a11y-${key}`} checked={prefs[key] === value} onChange={() => update(key, value)} />
      {label}
    </label>
  );

  return (
    <>
      <button ref={openerRef} type="button" className="btn" onClick={open} aria-haspopup="dialog">
        <IconA11y className="" />
        <span>Προσβασιμότητα</span>
      </button>
      {speaking !== 'idle' && (
        <div className="btn-row no-print" style={{ margin: 0 }}>
          <button type="button" className="btn" onClick={readAloud}>
            {speaking === 'speaking' ? 'Παύση ανάγνωσης' : 'Συνέχεια ανάγνωσης'}
          </button>
          <button type="button" className="btn" onClick={stopReading}>Διακοπή</button>
        </div>
      )}
      <dialog
        ref={dialogRef}
        className="a11y-dialog"
        aria-labelledby="a11y-title"
        onClose={() => openerRef.current?.focus()}
      >
        <div className="head">
          <h2 id="a11y-title">Ρυθμίσεις προσβασιμότητας</h2>
          <button type="button" className="btn" onClick={close}>Κλείσιμο</button>
        </div>
        <div className="body">
          <p className="hint">Οι αλλαγές εφαρμόζονται αμέσως και αποθηκεύονται μόνο σε αυτή τη συσκευή.</p>

          <fieldset>
            <legend>Μέγεθος κειμένου</legend>
            <div className="segmented">
              {radio('text', '100', '100%')}
              {radio('text', '125', '125%')}
              {radio('text', '150', '150%')}
              {radio('text', '200', '200%')}
            </div>
          </fieldset>

          <fieldset>
            <legend>Θέμα</legend>
            <div className="segmented">
              {radio('theme', 'system', 'Όπως η συσκευή')}
              {radio('theme', 'light', 'Ανοιχτό')}
              {radio('theme', 'dark', 'Σκοτεινό')}
              {radio('theme', 'contrast', 'Υψηλή αντίθεση')}
            </div>
          </fieldset>

          <fieldset>
            <legend>Γραμματοσειρά</legend>
            <div className="segmented">
              {radio('font', 'inter', 'Κανονική')}
              {radio('font', 'dyslexic', 'OpenDyslexic')}
              {radio('font', 'system', 'Της συσκευής μου')}
            </div>
          </fieldset>

          <fieldset>
            <legend>Ανάγνωση και κίνηση</legend>
            <label className="check">
              <input type="checkbox" checked={prefs.spacing} onChange={(e) => update('spacing', e.target.checked)} />
              Αυξημένα διαστήματα (γράμματα, λέξεις, γραμμές)
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.underline} onChange={(e) => update('underline', e.target.checked)} />
              Υπογράμμιση όλων των συνδέσμων
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.motion} onChange={(e) => update('motion', e.target.checked)} />
              Χωρίς κινήσεις
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.listonly} onChange={(e) => update('listonly', e.target.checked)} />
              Μόνο λίστα, χωρίς χάρτη
            </label>
          </fieldset>

          <div className="btn-stack">
            {canSpeak && (
              <button type="button" className="btn" onClick={readAloud}>Ανάγνωση της σελίδας φωναχτά</button>
            )}
            <button type="button" className="btn" onClick={reset}>Επαναφορά όλων</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

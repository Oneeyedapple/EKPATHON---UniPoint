// Απλά εικονίδια SVG. Είναι πάντα διακοσμητικά (aria-hidden): το κείμενο δίπλα τους λέει τι είναι.

type P = { className?: string };
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

export const IconReport = (p: P) => (
  <svg {...base} {...p}><path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><rect x="4" y="15" width="16" height="6" rx="2" /></svg>
);
export const IconMap = (p: P) => (
  <svg {...base} {...p}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);
export const IconList = (p: P) => (
  <svg {...base} {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></svg>
);
export const IconIndex = (p: P) => (
  <svg {...base} {...p}><path d="M5 20V11M12 20V4M19 20v-6" /></svg>
);
export const IconHelp = (p: P) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14" /><path d="M12 17.5h.01" /></svg>
);
export const IconA11y = (p: P) => (
  <svg {...base} {...p}><circle cx="12" cy="4.5" r="1.8" /><path d="M5 8.5l7 1.5 7-1.5" /><path d="M12 10v5l-3 6M12 15l3 6" /></svg>
);

const kindPaths: Record<string, React.ReactNode> = {
  elevator: (<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9.5 9L12 6.5 14.5 9M9.5 15l2.5 2.5 2.5-2.5" /></>),
  stairlift: (<><path d="M3 20h4v-4h4v-4h4V8h4" /><rect x="13" y="3" width="5" height="4" rx="1" /></>),
  ramp: (<><path d="M3 19h18L21 9z" /></>),
  toilet: (<><circle cx="12" cy="5" r="2" /><path d="M8 21v-6H6l2-6h8l2 6h-2v6" /></>),
  room: (<><path d="M4 21V4h12v17" /><path d="M16 21h4" /><circle cx="13" cy="13" r=".8" /></>),
  escalator: (<><path d="M3 19h4l9-11h5" /><path d="M7 15l4-5" /></>),
  other: (<><circle cx="12" cy="12" r="9" /><path d="M8 12h8M12 8v8" /></>),
};

export function KindIcon({ kind, className }: { kind: string } & P) {
  return <svg {...base} className={className}>{kindPaths[kind] ?? kindPaths.other}</svg>;
}

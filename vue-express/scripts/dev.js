// Τρέχει backend (3000) και frontend (5173) μαζί, χωρίς εξωτερικό πακέτο.
//   npm run dev
// Ctrl+C σταματά και τα δύο.
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';

let closing = false;

// Η θύρα του backend από το .env (PORT), αλλιώς 3000.
const envPort = (() => {
  try {
    return fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/^PORT=(\d+)/m)?.[1];
  } catch {
    return undefined;
  }
})();

const spawnOne = ([name, args, color]) => {
  // Windows: μία γραμμή εντολής μέσω shell (χωρίς ξεχωριστά args), ώστε να μη βγαίνει το DEP0190 του Node 24.
  const p = isWin
    ? spawn(`${npm} ${args.join(' ')}`, { stdio: ['inherit', 'pipe', 'pipe'], shell: true })
    : spawn(npm, args, { stdio: ['inherit', 'pipe', 'pipe'] });
  const prefix = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, out) =>
    stream.on('data', (buf) => {
      for (const line of buf.toString().split(/\r?\n/)) if (line) out.write(prefix + line + '\n');
    });
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on('exit', (code) => {
    console.log(`${prefix}έκλεισε (${code})`);
    shutdown();
  });
  procs.push(p);
  return p;
};

// Πρώτα το backend· το frontend ξεκινά μόλις απαντήσει ο server, ώστε να μη φαίνεται
// «http proxy error /api/events ECONNREFUSED» στην εκκίνηση (το frontend συνδεόταν πριν ακούει ο server).
const procs = [];
const API = `http://127.0.0.1:${process.env.PORT || envPort || 3000}/api/config`;
spawnOne(['backend', ['run', 'dev', '-w', 'backend'], '\x1b[36m']);
(async () => {
  const until = Date.now() + 30_000;
  while (Date.now() < until && !closing) {
    try {
      await fetch(API); // οποιαδήποτε απάντηση: ο server ακούει
      break;
    } catch {
      /* δεν ακούει ακόμη */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!closing) spawnOne(['frontend', ['run', 'dev', '-w', 'frontend'], '\x1b[35m']);
})();

function shutdown() {
  if (closing) return;
  closing = true;
  for (const p of procs) if (!p.killed) p.kill();
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

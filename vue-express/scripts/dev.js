// Τρέχει backend (3000) και frontend (5173) μαζί, χωρίς εξωτερικό πακέτο.
//   npm run dev
// Ctrl+C σταματά και τα δύο.
import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';

const procs = [
  ['backend', ['run', 'dev', '-w', 'backend'], '\x1b[36m'],
  ['frontend', ['run', 'dev', '-w', 'frontend'], '\x1b[35m'],
].map(([name, args, color]) => {
  const p = spawn(npm, args, { stdio: ['inherit', 'pipe', 'pipe'], shell: isWin });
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
  return p;
});

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  for (const p of procs) if (!p.killed) p.kill();
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

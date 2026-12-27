// Copies everything a command prints into logs/, so Claude can read the
// output (and any errors) straight from the folder instead of you pasting it.
//   logs/latest.log          the most recent command
//   logs/YYYY-MM-DD.log      every command that day, appended
// Nothing secret is printed by these scripts, so nothing secret lands here.
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { format } from 'node:util';

const dir = path.resolve('logs');
mkdirSync(dir, { recursive: true });
const stamp = new Date();
const day = path.join(dir, `${stamp.toISOString().slice(0, 10)}.log`);
const latest = path.join(dir, 'latest.log');
const header = `\n===== ${stamp.toLocaleString()} · node ${path.basename(process.argv[1])} ${process.argv.slice(2).join(' ')} =====\n`;
writeFileSync(latest, header);
appendFileSync(day, header);
const write = (s) => { try { appendFileSync(latest, s); appendFileSync(day, s); } catch {} };

for (const level of ['log', 'info', 'warn', 'error']) {
  const orig = console[level].bind(console);
  console[level] = (...args) => { orig(...args); write((level === 'error' || level === 'warn' ? `[${level}] ` : '') + format(...args) + '\n'); };
}
process.on('uncaughtException', (e) => { console.error('Crashed:', e?.stack || e); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error('Crashed:', e?.stack || e); process.exit(1); });
process.on('exit', (code) => write(`----- exit code ${code} -----\n`));

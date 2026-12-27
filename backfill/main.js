// Run by hand on the Mac: npm run backfill -- <check-in report.pdf>
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { promisify } from 'node:util';
import { run } from './run.js';
import { Stop } from './stop.js';

const exec = promisify(execFile);
const { stdin, stdout } = process;

async function pdfText(path) {
  try {
    return (await exec('pdftotext', ['-layout', '-enc', 'UTF-8', path, '-'])).stdout;
  } catch (e) {
    throw new Stop(e.code === 'ENOENT'
      ? 'pdftotext is missing. Install it with: brew install poppler'
      : `The PDF can’t be read: ${e.stderr.trim()}`);
  }
}

async function openBrowser(url) {
  console.log(`\nAllow access on the Strava page in your browser. If it didn’t open, go to:\n${url}`);
  await exec('open', [url]).catch(() => {});
}

const nowhere = () => new Writable({ write: (chunk, encoding, done) => done() });

async function question(text, { secret = false } = {}) {
  // Reading starts before the question shows, or the terminal could echo what is typed
  const terminal = createInterface({ input: stdin, output: secret ? nowhere() : stdout, terminal: true });
  try {
    return (await new Promise((resolve, reject) => {
      const stop = () => reject(new Stop('\nStopped. Nothing was added.'));
      terminal.once('close', stop);
      terminal.question(text).then(resolve, stop);
      if (secret) stdout.write(text);
    })).trim();
  } finally {
    terminal.close();
    if (secret) stdout.write('\n');
  }
}

try {
  if (!stdin.isTTY) throw new Stop('Run this in a terminal: it asks questions.');
  await run(process.argv.slice(2), {
    pdfText,
    openBrowser,
    say: console.log,
    ask: (text) => question(text),
    askSecret: (text) => question(text, { secret: true }),
  });
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  console.error(e.message);
  process.exitCode = 1;
}

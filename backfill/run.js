// The backfill: adds marks for past days to the shared log, from Strava and the gym's
// check-in report.
import { TODAY, full } from '../src/js/dates.js';
import { readShared, writeShared } from '../src/js/github.js';
import { checkInDays } from './check-ins.js';
import { Stop } from './stop.js';
import { rideDays } from './strava.js';

const FROM = '2026-09-01';
const ATTEMPTS = 5; // at the write, when the shared log keeps changing

const NAMES = { r: 'ride', l: 'lift' };

const PROBLEMS = {
  refused: 'GitHub refused that key. Check that it is complete, hasn’t expired, and can read and write the log’s repo.',
  unavailable: 'GitHub can’t be reached, or can’t answer now.',
  unreadable: 'The shared log can’t be read.',
  conflict: 'The shared log keeps changing.',
};

// Calls GitHub, putting any problem in words, followed by `outcome`.
async function explaining(action, outcome) {
  try {
    return await action();
  } catch (e) {
    if (!PROBLEMS[e.kind]) throw e;
    throw new Stop(`${PROBLEMS[e.kind]} ${outcome}`);
  }
}

async function readLog(key) {
  const found = await readShared(key);
  if (!found) throw new Stop('There is no shared log yet. Connect the device with the main log first. Nothing was added.');
  return found;
}

const isFree = ({ log, changed }, day) => !(day in log) && !(day in changed); // a cleared day is in `changed`

// Writes the marks for days that are still free. Returns those days. The marks get no
// time of change, so any change made on a device wins over them.
async function addMarks(key, marks) {
  for (let i = 1; ; i++) {
    const { log, version } = await readLog(key);
    const added = Object.keys(marks).filter((day) => isFree(log, day));
    if (!added.length) return added;
    const next = { ...log, log: { ...log.log, ...Object.fromEntries(added.map((day) => [day, marks[day]])) } };
    try {
      await writeShared(key, next, { version });
      return added;
    } catch (e) {
      if (e.kind !== 'conflict' || i === ATTEMPTS) throw e;
    }
  }
}

const countDays = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

// Runs the program with the command's arguments. Throws a Stop when it can't go on.
//   pdfText(path)      resolves to a PDF's text
//   openBrowser(url)   shows a web page
//   say(line)          prints a line
//   ask(question)      resolves to what the athlete types
//   askSecret(question)  the same, without showing it
export async function run(args, { pdfText, openBrowser, say, ask, askSecret }) {
  if (args.length !== 1) throw new Stop('Usage: npm run backfill -- <check-in report.pdf>');
  const lifts = checkInDays(await pdfText(args[0]));

  const clientId = await ask('Strava client ID: ');
  const secret = await askSecret('Strava client secret: ');
  const key = await askSecret('GitHub key: ');
  const { log } = await explaining(() => readLog(key), 'Nothing was added.');
  const rides = await rideDays({ clientId, secret, openBrowser, from: FROM, to: TODAY });

  const marks = {}, both = [], differ = [];
  const recorded = [...new Set([...rides, ...lifts])].filter((day) => day >= FROM && day <= TODAY).sort();
  for (const day of recorded) {
    const mark = lifts.has(day) ? 'l' : 'r';
    if (isFree(log, day)) {
      marks[day] = mark;
      if (rides.has(day) && lifts.has(day)) both.push(day);
    } else if (log.log[day] !== mark) {
      differ.push(`${full(day)}: ${NAMES[log.log[day]] ?? 'cleared'} in the log, ${NAMES[mark]} in the records`);
    }
  }
  const list = (heading, lines) => {
    if (lines.length) say(['', heading, ...lines.map((line) => `  ${line}`)].join('\n'));
  };
  const count = Object.keys(marks).length;
  list(`To add (${countDays(count)}):`, Object.entries(marks).map(([day, mark]) => `${full(day)}: ${NAMES[mark]}`));
  list('Both a ride and a lift, so added as a lift:', both.map(full));
  list('Left as they are, though the records differ:', differ);
  say('');
  if (!count) return say('Nothing to add.');

  if (!/^y(es)?$/i.test((await ask(`Add ${countDays(count)} to the shared log? (y/n) `)).trim())) {
    return say('Nothing was added.');
  }
  const added = await explaining(() => addMarks(key, marks), 'Run this again to see what is still to add.');
  say(`Added ${countDays(added.length)}.`);
  list('Not added, as the log changed since the list above:', Object.keys(marks).filter((day) => !added.includes(day)).map(full));
}

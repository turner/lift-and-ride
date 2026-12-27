// Runs the backfill program for a test, with everything outside it made up: the gym's
// report, the terminal, the browser, Strava and GitHub.
import http from 'node:http';
import { vi } from 'vitest';
import { FakeGitHub, KEY } from './github.js';

export const CLIENT_ID = '12345';
export const SECRET = 'strava-secret';
const CODE = 'strava-code';
const ACCESS = 'strava-access';

const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });

// Stands in for Strava, with one athlete's activities.
export class FakeStrava {
  granted = 'read,activity:read_all'; // what the athlete allows
  denied = false; // the athlete presses Cancel
  secret = SECRET; // the secret it accepts
  failure = null; // a status to give when asked for activities

  constructor(activities = []) { this.activities = activities; }

  // The athlete's browser: shows Strava's page, then goes back to the program.
  approve = async (address) => {
    const url = new URL(address);
    const asked = Object.fromEntries(url.searchParams);
    if (url.origin + url.pathname !== 'https://www.strava.com/oauth/authorize') throw new Error(`Opened ${address}`);
    if (asked.client_id !== CLIENT_ID || asked.response_type !== 'code') throw new Error('Strava refuses this');
    if (asked.scope !== 'activity:read_all') throw new Error(`Asked for ${asked.scope}`);
    const answer = this.denied ? { error: 'access_denied' } : { code: CODE, scope: this.granted };
    await visit(`${asked.redirect_uri}favicon.ico`);
    await visit(`${asked.redirect_uri}?${new URLSearchParams({ ...answer, state: 'forged' })}`);
    await visit(`${asked.redirect_uri}?${new URLSearchParams({ ...answer, state: asked.state })}`);
  };

  fetch = async (address, { method = 'GET', headers, body } = {}) => {
    const url = new URL(address);
    if (url.pathname === '/api/v3/oauth/token') {
      const sent = Object.fromEntries(new URLSearchParams(body));
      const good = method === 'POST' && sent.client_id === CLIENT_ID && sent.client_secret === this.secret
        && sent.code === CODE && sent.grant_type === 'authorization_code';
      return good ? reply(200, { access_token: ACCESS }) : reply(401, {});
    }
    if (url.pathname !== '/api/v3/athlete/activities') throw new Error(`Unexpected request: ${url}`);
    if (headers.Authorization !== `Bearer ${ACCESS}`) return reply(401, {});
    if (this.failure) return reply(this.failure, {});
    const { after = 0, page = 1, per_page: size = 30 } = Object.fromEntries(url.searchParams);
    const found = this.activities.filter((a) => Date.parse(a.start_date) / 1000 > after);
    return reply(200, found.slice((page - 1) * size, page * size));
  };
}

const visit = (url) => new Promise((resolve, reject) => {
  http.get(url, (res) => res.resume().on('end', resolve)).on('error', reject);
});

// An activity as Strava lists it. `local` is when it started, there; `utc` is the same moment.
export const activity = (local, sport_type = 'Ride', { utc = local, ...rest } = {}) => ({
  name: 'Made-up name', distance: 12345.6, sport_type, start_date: `${utc}Z`, start_date_local: `${local}Z`, ...rest,
});

export const COLUMNS = 'First name        Last name        Date         Time in    Check-in Location';

// One row of the gym's report. `date` is as printed there: MM/DD/YYYY.
export const checkIn = (date, time = '12:30 PM') => `Pat               Example          ${date}   ${time}   Some Gym`;

// The text of the gym's report.
export const report = (...rows) => `           Some Gym

Some Gym | Check-In                     Generated on: 12/20/2026 @
Report                                                 09:25am

Date Interval:     01/01/2026 - 12/20/2026
Member Name:       Pat Example
Check-In Location:

${COLUMNS}
${rows.join('\n')}
\f`;

// Runs the program once. `answer` is the reply to its question, or a function that
// gives it. Resolves to what the athlete saw and was asked.
export async function backfill({
  today = '2026-12-20', args = ['report.pdf'], pdf = report(), strava = new FakeStrava(), github = new FakeGitHub({ log: {} }),
  answer = 'y', secret = SECRET, key = KEY,
} = {}) {
  vi.stubGlobal('fetch', (url, options) =>
    (new URL(url).hostname === 'api.github.com' ? github : strava).fetch(url, options));
  vi.useFakeTimers({ toFake: ['Date'] });
  const [y, m, d] = today.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, 12));
  vi.resetModules();
  const { run } = await import('../backfill/run.js');

  const lines = [], secrets = [];
  let question = null;
  let problem = null;
  try {
    await run(args, {
      pdfText: async () => pdf,
      openBrowser: strava.approve,
      say: (line) => lines.push(line),
      ask: async (q) => {
        if (/client id/i.test(q)) return CLIENT_ID;
        question = q;
        return typeof answer === 'function' ? answer() : answer;
      },
      askSecret: async (q) => {
        secrets.push(q);
        return /strava/i.test(q) ? secret : key;
      },
    });
  } catch (e) {
    if (e.name !== 'Stop') throw e;
    problem = e.message;
  }
  return { output: lines.join('\n'), question, secrets, problem };
}

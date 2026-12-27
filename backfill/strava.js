// Reads rides from Strava's API. See https://developers.strava.com/docs/authentication/
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { add, isDay, toD } from '../src/js/dates.js';
import { Stop } from './stop.js';

const API = 'https://www.strava.com/api/v3';
const SCOPE = 'activity:read_all'; // includes activities only the athlete can see
const PER_PAGE = 200;
const TIMEOUT = 30000; // ms

// Strava's names for every sport done on a cycle.
const RIDES = [
  'Ride', 'GravelRide', 'MountainBikeRide', 'EBikeRide', 'EMountainBikeRide', 'VirtualRide', 'Velomobile', 'Handcycle',
];

async function call(url, options) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT) });
    if (res.ok) return await res.json();
  } catch (e) {
    throw new Stop('Strava can’t be reached. Nothing was added.');
  }
  throw new Stop(res.status === 400 || res.status === 401
    ? 'Strava refused the client ID or secret. Nothing was added.'
    : `Strava can’t answer now (${res.status}). Nothing was added.`);
}

// Strava gives access only through its own page, which then sends the browser back to an
// address on this Mac. Resolves to the code that came with it.
async function approval(clientId, openBrowser) {
  const state = randomUUID(); // shows that a request came from the page opened here
  const server = http.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject).listen(0, '127.0.0.1', resolve);
  });
  try {
    const answered = new Promise((resolve) => {
      server.on('request', (req, res) => {
        const answer = new URL(req.url, 'http://127.0.0.1').searchParams;
        const ours = answer.get('state') === state;
        res.writeHead(ours ? 200 : 404, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
        res.end(ours ? 'You can close this tab and go back to the Terminal.' : '', () => ours && resolve(answer));
      });
    });
    const page = new URL('https://www.strava.com/oauth/authorize');
    page.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `http://127.0.0.1:${server.address().port}/`,
      response_type: 'code',
      scope: SCOPE,
      state,
    });
    await openBrowser(page.href);
    const answer = await answered;
    if (!answer.get('code') || !answer.get('scope')?.split(/[ ,]/).includes(SCOPE)) {
      throw new Stop('Strava wasn’t allowed to share all your activities. Nothing was added.');
    }
    return answer.get('code');
  } finally {
    server.close();
  }
}

// The days from `from` to `to` on which a ride started, by the clock where it started.
export async function rideDays({ clientId, secret, openBrowser, from, to }) {
  const code = await approval(clientId, openBrowser);
  const { access_token: token } = await call(`${API}/oauth/token`, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId, client_secret: secret, code, grant_type: 'authorization_code',
    }),
  });
  const days = new Set();
  // A local day can start up to 14 hours before the same day in UTC
  const after = toD(add(from, -1)) / 1000;
  for (let page = 1; ; page++) {
    const activities = await call(
      `${API}/athlete/activities?${new URLSearchParams({ after, page, per_page: PER_PAGE })}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!activities.length) return days; // a short page isn't always the last
    for (const { sport_type: sport, start_date_local: start } of activities) {
      const day = start?.slice(0, 10) ?? '';
      if (!sport || !isDay(day)) throw new Stop('Strava sent an activity that can’t be read. Nothing was added.');
      if (RIDES.includes(sport) && day >= from && day <= to) days.add(day);
    }
  }
}

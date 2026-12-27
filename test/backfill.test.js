// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { COLUMNS, FakeStrava, SECRET, activity, backfill, checkIn, report } from './backfill.js';
import { FakeGitHub, KEY } from './github.js';

describe('a backfill', () => {
  it('adds rides from Strava and lifts from check-ins, and only days and marks', async () => {
    const github = new FakeGitHub({ log: {} });
    const { output, problem } = await backfill({
      github,
      strava: new FakeStrava([activity('2026-12-01T08:00:00')]),
      pdf: report(checkIn('12/03/2026')),
    });

    expect(problem).toBe(null);
    expect(output).toContain('Tue, Dec 1: ride');
    expect(output).toContain('Thu, Dec 3: lift');
    expect(github.shared).toEqual({ version: 1, log: { '2026-12-01': 'r', '2026-12-03': 'l' }, changed: {} });
  });

  it('asks before it writes, and without a yes writes nothing', async () => {
    const github = new FakeGitHub({ log: {} });
    const rides = new FakeStrava([activity('2026-12-01T08:00:00')]);

    for (const answer of ['n', '']) {
      const { output, question } = await backfill({ github, strava: rides, answer });
      expect(output).toContain('Tue, Dec 1: ride');
      expect(question).toBe('Add 1 day to the shared log? (y/n) ');
    }

    expect(github.writes).toBe(0);
  });

  it('adds nothing, and asks nothing, the second time', async () => {
    const github = new FakeGitHub({ log: {} });
    const inputs = {
      github,
      strava: new FakeStrava([activity('2026-12-01T08:00:00'), activity('2026-12-03T08:00:00')]),
      pdf: report(checkIn('12/03/2026')),
    };
    await backfill(inputs);

    const { output, question } = await backfill(inputs);

    expect(output.trim()).toBe('Nothing to add.');
    expect(question).toBe(null);
    expect(github.writes).toBe(1);
  });

  it('covers 1 September 2026 to today', async () => {
    const github = new FakeGitHub({ log: {} });
    await backfill({
      github,
      today: '2026-12-20',
      strava: new FakeStrava([activity('2026-08-30T08:00:00'), activity('2026-09-02T08:00:00'), activity('2026-12-21T08:00:00')]),
      pdf: report(checkIn('08/31/2026'), checkIn('09/01/2026'), checkIn('12/20/2026'), checkIn('12/21/2026')),
    });

    expect(github.shared.log).toEqual({ '2026-09-01': 'l', '2026-09-02': 'r', '2026-12-20': 'l' });
  });

  it('makes a day with both a lift, and lists it', async () => {
    const github = new FakeGitHub({ log: {} });
    const { output } = await backfill({
      github,
      strava: new FakeStrava([activity('2026-12-03T08:00:00')]),
      pdf: report(checkIn('12/03/2026')),
    });

    expect(output).toContain('Both a ride and a lift, so added as a lift:\n  Thu, Dec 3');
    expect(github.shared.log).toEqual({ '2026-12-03': 'l' });
  });

  it('asks for both secrets each time without showing them', async () => {
    const { output, secrets } = await backfill({ strava: new FakeStrava([activity('2026-12-01T08:00:00')]) });

    expect(secrets).toEqual(['Strava client secret: ', 'GitHub key: ']);
    expect(output).not.toContain(SECRET);
    expect(output).not.toContain(KEY);
  });

  it('needs the path of the report', async () => {
    expect((await backfill({ args: [] })).problem).toMatch(/^Usage/);
  });
});

describe('days already in the shared log', () => {
  it('keep their marks, and disagreements are listed', async () => {
    const before = { log: { '2026-12-01': 'l', '2026-12-03': 'r', '2026-12-04': 'r' }, changed: { '2026-12-03': '2026-12-03T18:20:00.000Z' } };
    const github = new FakeGitHub(before);
    const { output } = await backfill({
      github,
      strava: new FakeStrava(['01', '04', '05'].map((d) => activity(`2026-12-${d}T08:00:00`))),
      pdf: report(checkIn('12/03/2026')),
    });

    expect(output).toContain(`the records differ:
  Tue, Dec 1: lift in the log, ride in the records
  Thu, Dec 3: ride in the log, lift in the records
`);
    expect(output).not.toContain('Dec 4');
    expect(github.shared).toEqual({ version: 1, log: { ...before.log, '2026-12-05': 'r' }, changed: before.changed });
  });

  it('stay cleared if they were recorded as cleared', async () => {
    const github = new FakeGitHub({ log: {}, changed: { '2026-12-01': '2026-12-02T18:20:00.000Z' } });
    const { output } = await backfill({ github, strava: new FakeStrava([activity('2026-12-01T08:00:00')]) });

    expect(output).toContain('Tue, Dec 1: cleared in the log, ride in the records');
    expect(output).toContain('Nothing to add.');
    expect(github.writes).toBe(0);
  });

  it.each([
    ['while the question waits', (github, change) => ({ answer: () => { change(); return 'y'; } })],
    ['during the write', (github, change) => { github.beforeWrite = change; return {}; }],
  ])('win when they are marked or cleared %s', async (_, arrange) => {
    const github = new FakeGitHub({ log: {} });
    const changed = { '2026-12-01': '2026-12-20T11:00:00.000Z', '2026-12-02': '2026-12-20T11:00:00.000Z' };
    const { output } = await backfill({
      github,
      strava: new FakeStrava(['01', '02', '03'].map((d) => activity(`2026-12-${d}T08:00:00`))),
      ...arrange(github, () => { github.shared = { log: { '2026-12-01': 'l' }, changed }; }),
    });

    expect(github.shared).toEqual({ version: 1, log: { '2026-12-01': 'l', '2026-12-03': 'r' }, changed });
    expect(output).toContain('Added 1 day.');
    expect(output).toContain('Not added, as the log changed since the list above:\n  Tue, Dec 1\n  Wed, Dec 2');
  });
});

describe('rides from Strava', () => {
  const daysAdded = async (activities) => {
    const github = new FakeGitHub({ log: {} });
    await backfill({ github, strava: new FakeStrava(activities) });
    return Object.keys(github.shared.log);
  };

  it.each([
    'Ride', 'GravelRide', 'MountainBikeRide', 'EBikeRide', 'EMountainBikeRide', 'VirtualRide', 'Velomobile', 'Handcycle',
  ])('include a %s of any length', async (sport) => {
    expect(await daysAdded([activity('2026-12-01T08:00:00', sport, { distance: 0 })])).toEqual(['2026-12-01']);
  });

  it.each(['Run', 'Walk', 'WeightTraining', 'VirtualRun'])('leave out a %s', async (sport) => {
    expect(await daysAdded([activity('2026-12-01T08:00:00', sport)])).toEqual([]);
  });

  it('fall on the day they started by the local clock', async () => {
    expect(await daysAdded([
      activity('2026-09-01T06:00:00', 'Ride', { utc: '2026-08-31T16:00:00' }),
      activity('2026-12-05T21:00:00', 'Ride', { utc: '2026-12-06T02:00:00' }),
    ])).toEqual(['2026-09-01', '2026-12-05']);
  });

  it('are read from every page', async () => {
    const runs = Array.from({ length: 450 }, () => activity('2026-10-01T08:00:00', 'Run'));
    expect(await daysAdded([...runs, activity('2026-12-01T08:00:00')])).toEqual(['2026-12-01']);
  });

  it.each([
    ['the athlete cancels', (s) => { s.denied = true; }, /wasn’t allowed/],
    ['private rides are not shared', (s) => { s.granted = 'read,activity:read'; }, /wasn’t allowed/],
    ['the secret is wrong', (s) => { s.secret = 'another'; }, /refused the client ID or secret/],
    ['Strava is busy', (s) => { s.failure = 429; }, /can’t answer now \(429\)/],
    ['an activity can’t be read', (s) => { s.activities.push({ start_date: '2026-12-02T08:00:00Z' }); }, /can’t be read/],
  ])('stop the program without writing when %s', async (_, arrange, expected) => {
    const github = new FakeGitHub({ log: {} });
    const strava = new FakeStrava([activity('2026-12-01T08:00:00')]);
    arrange(strava);

    expect((await backfill({ github, strava })).problem).toMatch(expected);
    expect(github.writes).toBe(0);
  });
});

describe('check-ins', () => {
  it('make one lift when there are several on a day', async () => {
    const github = new FakeGitHub({ log: {} });
    const { output } = await backfill({ github, pdf: report(checkIn('12/03/2026'), checkIn('12/03/2026', '2:15 PM')) });

    expect(output).toContain('To add (1 day):');
    expect(github.shared.log).toEqual({ '2026-12-03': 'l' });
  });

  it('are read from every page', async () => {
    const github = new FakeGitHub({ log: {} });
    await backfill({ github, pdf: report(checkIn('12/01/2026'), `\f${COLUMNS}`, checkIn('12/03/2026')) });

    expect(github.shared.log).toEqual({ '2026-12-01': 'l', '2026-12-03': 'l' });
  });

  it.each([
    ['a date that isn’t real', checkIn('02/30/2026')],
    ['a date in another form', checkIn('3 Dec 2026')],
    ['no time', 'Pat   Example   12/03/2026   Some Gym'],
    ['part of a row', 'Example-Surname'],
  ])('stop the program without writing or asking for secrets when a row has %s', async (_, row) => {
    const github = new FakeGitHub({ log: {} });
    const { problem, secrets } = await backfill({ github, pdf: report(checkIn('12/01/2026'), row) });

    expect(problem).toContain('rows that can’t be read');
    expect(problem).toContain(row);
    expect(secrets).toEqual([]);
    expect(github.writes).toBe(0);
  });

  it('stop the program when the PDF is something else', async () => {
    expect((await backfill({ pdf: 'A scanned letter' })).problem).toMatch(/No check-ins were found/);
  });
});

describe('GitHub', () => {
  it.each([
    ['the key is refused', { key: 'wrong' }, new FakeGitHub({ log: {} }), /refused that key.*Nothing was added/],
    ['there is no shared log', {}, new FakeGitHub(), /no shared log yet/],
  ])('stops the program when %s', async (_, options, github, expected) => {
    expect((await backfill({ github, ...options })).problem).toMatch(expected);
    expect(github.writes).toBe(0);
  });

  it('does not claim nothing was added when a write fails', async () => {
    const github = new FakeGitHub({ log: {} });
    const { problem } = await backfill({
      github,
      strava: new FakeStrava([activity('2026-12-01T08:00:00')]),
      answer: () => { github.online = false; return 'y'; },
    });

    expect(problem).toMatch(/can’t be reached.*Run this again/);
  });
});

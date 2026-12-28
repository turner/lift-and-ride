// Date helpers. All dates are ISO "YYYY-MM-DD" strings handled in UTC
// so day arithmetic never drifts across DST changes.

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const toD = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const iso = (d) => d.toISOString().slice(0, 10);

export const add = (s, n) => {
  const d = toD(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};

export const daysBetween = (from, to) => (toD(to) - toD(from)) / 864e5;

export const short = (s) => {
  const d = toD(s);
  return MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
};

// "Dec 20", with the year when it is not the current one: "Dec 20, 2025".
export const dated = (s) => {
  const year = s.slice(0, 4);
  return short(s) + (year === TODAY.slice(0, 4) ? '' : `, ${year}`);
};

export const weekday = (s) => DOW[toD(s).getUTCDay()];

export const dayOfMonth = (s) => toD(s).getUTCDate();

// "Sun, Dec 20", with the year likewise.
export const full = (s) => `${weekday(s)}, ${dated(s)}`;

// "Dec 19 – 27, 2026", "Jan 24 – Feb 1, 2027" or "Dec 28, 2026 – Jan 5, 2027".
export const range = (from, to) => {
  const year = (s) => s.slice(0, 4), month = (s) => s.slice(0, 7);
  const start = short(from) + (year(from) === year(to) ? '' : `, ${year(from)}`);
  const end = month(from) === month(to) ? toD(to).getUTCDate() : short(to);
  return `${start} – ${end}, ${year(to)}`;
};

// True only for real calendar days: "2026-02-30" is not one.
export const isDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = toD(s);
  return !Number.isNaN(d.getTime()) && iso(d) === s;
};

const now = new Date();
export const TODAY = iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));

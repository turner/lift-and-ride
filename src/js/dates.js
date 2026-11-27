// Date helpers. All dates are ISO "YYYY-MM-DD" strings handled in UTC
// so day arithmetic never drifts across DST changes.

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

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

export const short = (s) => {
  const d = toD(s);
  return MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
};

const now = new Date();
export const TODAY = iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));

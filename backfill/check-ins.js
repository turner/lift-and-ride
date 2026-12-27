// Reads the gym's check-in report.
import { isDay } from '../src/js/dates.js';
import { Stop } from './stop.js';

const COLUMNS = /^First name\s+Last name\s+Date\s+Time in\s+Check-in Location$/i;
const ROW = /^\S.*\s(\d{2})\/(\d{2})\/(\d{4})\s+\d{1,2}:\d{2} [AP]M(\s|$)/i;

// The days with a check-in, given the report's text. Every line below the column
// headings must be a check-in, so that none is missed.
export function checkInDays(text) {
  const lines = text.split(/[\n\f]/).map((line) => line.trim()).filter(Boolean);
  const start = lines.findIndex((line) => COLUMNS.test(line));
  if (start < 0) throw new Stop('No check-ins were found in the PDF. Nothing was added.');
  const days = new Set();
  const unread = [];
  for (const line of lines.slice(start)) {
    if (COLUMNS.test(line)) continue; // repeated on each page
    const [, month, date, year] = line.match(ROW) ?? [];
    const day = `${year}-${month}-${date}`;
    if (isDay(day)) days.add(day);
    else unread.push(line);
  }
  if (unread.length) {
    throw new Stop(['The PDF has rows that can’t be read. Nothing was added.', ...unread].join('\n  '));
  }
  return days;
}

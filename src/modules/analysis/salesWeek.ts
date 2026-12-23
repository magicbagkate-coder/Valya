import type { DayRange } from './dates';

import { dayText, labelRange } from './dates';

const WEEK_DAYS = 7;
// The day number 0 (1970-01-01) is a Thursday, so a Tuesday has the rest 5.
const TUESDAY_REST = 5;

/** The last full sales week of the team before today: from Wednesday to Tuesday. */
export function lastSalesWeek(today: number): DayRange {
  const yesterday = today - 1;
  const to = yesterday - ((yesterday - TUESDAY_REST) % WEEK_DAYS + WEEK_DAYS) % WEEK_DAYS;
  return { from: to - WEEK_DAYS + 1, to };
}

const labelDay = (day: number): string => dayText(day).replace('.', ',');

/** Writes a range in the style of the sheet: "21,10", "16-22,12", or "30,12-05,01". */
export function rangeLabel({ from, to }: DayRange): string {
  if (from === to) return labelDay(to);
  const [startDay, startMonth] = labelDay(from).split(',');
  return labelDay(to).endsWith(`,${startMonth}`) ? `${startDay}-${labelDay(to)}` : `${labelDay(from)}-${labelDay(to)}`;
}

/** Tells if a new sales column would count days again that the last column of the sheet already has. The same period is not an overlap. */
export function overlapsLast(job: { header: string; range: DayRange; today: number }): boolean {
  const last = labelRange(job.header, job.today);
  if (!last || (last.from === job.range.from && last.to === job.range.to)) return false;
  return job.range.from <= last.to;
}

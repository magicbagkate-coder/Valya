import type { ChatState } from './chatState';

import { parseHints } from '@/modules/report';
import { hintsToState } from './hintsToState';

// A year after a date: "08,12,2026" is the date "08,12".
const YEAR_SUFFIX = /([.,]\d{1,2})\s*[.,]\s*20\d{2}\b/g;
// A stock file can be named only with a date: "09,12,2026 остатки.xlsx". A day is 1–31, a month is 1–12.
const BARE_DATE = /(?<!\d)(0?[1-9]|[12]\d|3[01])\s*[.,]\s*(0?[1-9]|1[0-2])(?!\d)/;

const padPart = (value: string | undefined): string => (value ?? '').padStart(2, '0');

function bareDate(name: string): ChatState {
  const found = BARE_DATE.exec(name);
  return found ? { stockDate: `${padPart(found[1])},${padPart(found[2])}` } : {};
}

/**
 * Reads what the name of a file says: the period of a sales file ("продажи 02-08,12.xlsx") or the date of a stock file ("09,12,2026 остатки.xlsx").
 * A sales file gives only the period, a stock file gives only the date. A stock file named with a period gives nothing.
 */
export function fileHints(job: { kind: 'sales' | 'stock'; name: string }): ChatState {
  const name = job.name.replace(/\.[a-z0-9]+$/i, '').replace(YEAR_SUFFIX, '$1');
  const found = hintsToState(parseHints(name));
  if (job.kind === 'sales') return found.period ? { period: found.period } : {};
  if (found.stockDate) return { stockDate: found.stockDate };
  return found.period ? {} : bareDate(name);
}

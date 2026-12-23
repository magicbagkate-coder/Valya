import type { DayRange } from '@/modules/analysis';

import { parseIsoDay } from '@/modules/analysis';

/** What Claude asked for: an update from 1C, with the sales days if the user named them. unclear: the days could not be read, so nothing may be written. */
export type OnecRequest = { range?: DayRange; unclear: boolean };

const textOf = (input: unknown, name: string): string => {
  const value: unknown = typeof input === 'object' && input !== null ? Reflect.get(input, name) : undefined;
  return typeof value === 'string' ? value.trim() : '';
};

/** Reads the input of the tool. No days means the last full week. One day alone, or a wrong order, is unclear. */
export function readOnecRequest(input: unknown): OnecRequest {
  const [first, last] = [textOf(input, 'from'), textOf(input, 'to')];
  if (first === '' && last === '') return { unclear: false };
  const from = parseIsoDay(first);
  const to = parseIsoDay(last);
  if (from === undefined || to === undefined || from > to) return { unclear: true };
  return { range: { from, to }, unclear: false };
}

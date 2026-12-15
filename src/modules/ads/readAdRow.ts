import type { AdNumberKey } from './adColumns';
import type { AdRow } from './adRow';

import { AD_NUMBER_COLUMNS } from './adColumns';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(',', '.').replace(/[^\d.-]/g, '');
  if (cleaned === '') return undefined;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readAccount(value: unknown): 1 | 2 | undefined {
  const account = readNumber(value);
  return account === 1 || account === 2 ? account : undefined;
}

function readNumbers(input: object): Map<AdNumberKey, number> {
  const numbers = new Map<AdNumberKey, number>();
  for (const column of AD_NUMBER_COLUMNS) {
    const value = readNumber(Reflect.get(input, column.key));
    if (value !== undefined) numbers.set(column.key, value);
  }
  return numbers;
}

function readDay(input: object): string | undefined {
  const date = String(Reflect.get(input, 'date') ?? '').trim();
  return ISO_DAY.test(date) && !Number.isNaN(Date.parse(date)) ? date : undefined;
}

/** Reads the input of the tool save_ad_report. It gives nothing if the date or the account is wrong, so a bad row never reaches the sheet. */
export function readAdRow(input: unknown): AdRow | undefined {
  if (typeof input !== 'object' || input === null) return undefined;
  const date = readDay(input);
  const account = readAccount(Reflect.get(input, 'account'));
  if (date === undefined || account === undefined) return undefined;
  return { date, account, numbers: readNumbers(input), note: String(Reflect.get(input, 'note') ?? '').trim() };
}

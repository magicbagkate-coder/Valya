import { MAX_AGE_DAYS } from './analysisRules';
import { dayText, labelRange } from './dates';
import { findColumns } from './findColumns';

const STOCK_WORD = /^\s*остаток/i;

/**
 * The rule of the team: no analysis without data of the last 3 days. The date of the data is the date in the header of the stock column "остатокДД,ММ".
 * It gives an empty text if the data is fresh, or the message for the team if the data is old or the date cannot be read.
 */
export function staleNotice(headers: string[], today: number): string {
  const header = headers[findColumns(headers).stock] ?? '';
  const day = labelRange(header.replace(STOCK_WORD, '').trim(), today)?.to;
  if (day !== undefined && today - day <= MAX_AGE_DAYS) return '';
  const last = day === undefined ? 'дату остатков в таблице прочитать не получилось' : `последние остатки в таблице на ${dayText(day)}`;
  return `⛔ Анализ не делаю: нет свежих данных за последние ${MAX_AGE_DAYS} дня (${last}). Напишите «обнови из 1С» или пришлите свежие файлы продаж и остатков, и после записи в таблицу я сделаю анализ.`;
}

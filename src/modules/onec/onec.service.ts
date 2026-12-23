import { Injectable } from '@nestjs/common';

import type { OnecNumbers } from '@/modules/report';
import type { OnecPage } from './readOnec';

import { appEnv } from '@/config/appEnv';
import { readPage, sumSales, sumStock } from './readOnec';

const TIMEOUT_MS = 60_000;
// 1C also serves the shop, so the bot asks for only a few pages at the same time.
const PAGES_AT_ONCE = 3;
// The stock file of the team is the sum of these warehouses (checked on the file of 2026-12-23: 684 of 689 rows were equal).
const STOCK_PLACES = ['Склад Раса', 'Склад Galantyle_Сумки', 'INSTAGRAM', 'Склад _Одесса', 'Сайт'];

/** The days to read, as "YYYY-MM-DD". */
export type OnecDays = { from: string; to: string; stockDay: string };

/** Reads the sales and the stock from 1C. The service of 1C is read-only, so this can change nothing there. */
@Injectable()
export class OnecService {
  private async askPage(path: string, page: number): Promise<OnecPage> {
    const { url, login, password } = appEnv.onec;
    if (!url || !login || !password) throw new Error('ONEC_URL, ONEC_LOGIN, or ONEC_PASSWORD is not set in .env.');
    const access = Buffer.from(`${login}:${password}`, 'utf8').toString('base64');
    const response = await fetch(`${url}${path}&page=${page}`, { headers: { Authorization: `Basic ${access}`, Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`1C answered with the code ${response.status}.`);
    return readPage(await response.json());
  }

  private async askAll(path: string): Promise<unknown[]> {
    const first = await this.askPage(path, 1);
    const items = [...first.items];
    for (let page = 2; page <= first.pages; page += PAGES_AT_ONCE) {
      const numbers = Array.from({ length: Math.min(PAGES_AT_ONCE, first.pages - page + 1) }, (_empty, index) => page + index);
      const parts = await Promise.all(numbers.map((one) => this.askPage(path, one)));
      items.push(...parts.flatMap((part) => part.items));
    }
    return items;
  }

  /** The sold pieces (without the returns) of the days, and the stock at the end of the stock day, for each article. */
  async readNumbers(days: OnecDays): Promise<OnecNumbers> {
    const period = `from=${days.from}&to=${days.to}`;
    const sales = await this.askAll(`/sales?${period}`);
    const returns = await this.askAll(`/returns?${period}`);
    const stock = await this.askAll(`/stock/at?date=${days.stockDay}`);
    return { sales: sumSales(sales, returns), stock: sumStock(stock, STOCK_PLACES) };
  }
}

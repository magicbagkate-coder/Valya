import { Injectable } from '@nestjs/common';

import type { DayRange } from '@/modules/analysis';
import type { OnecAnswer } from '@/modules/onec';
import type { SheetSnapshot } from '@/modules/sheet';
import type { RunOutcome } from './runOutcome';

import { clockDay, isoDay, labelRange, lastSalesWeek, overlapsLast, rangeLabel } from '@/modules/analysis';
import { MAY_BE_EMPTY, OnecService } from '@/modules/onec';
import { clockText } from '@/modules/reminder';
import { buildPlan, checkBefore, checkLive, formatReport, ownProducts } from '@/modules/report';
import { notWritten, stoppedRun } from './runOutcome';
import { TableWriter } from './tableWriter';

/** The sales days. Without them the run takes the last full week, from Wednesday to Tuesday. */
export type OnecInput = { chatId: number; range?: DayRange };

type LiveJob = { range: DayRange; today: number; answer: OnecAnswer; snapshot: SheetSnapshot };

const NO_SALES = 'В 1С нет продаж за {period}. Ничего не записал.';
const FUTURE_TEXT = 'Период {period} ещё не закончился. Назови период, который заканчивается не позже сегодняшнего дня. Ничего не записал.';
const OVERLAP_TEXT = 'Период {period} пересекается с последней колонкой продаж «{last}», одни и те же продажи посчитались бы дважды. Ничего не записал.';

const todayNumber = (): number => clockDay(clockText(Date.now())) ?? 0;

/** The run without files: the sales and the stock come from 1C. The stock is the stock of this moment. */
@Injectable()
export class OnecRun {
  constructor(
    private readonly writer: TableWriter,
    private readonly onec: OnecService,
  ) {}

  /** Tells if the sheet already has the stock of today and the last full sales week. */
  async isFresh(): Promise<boolean> {
    const { headers, stockIndex } = await this.writer.readSheet();
    const today = todayNumber();
    const stockDay = labelRange((headers[stockIndex] ?? '').replace(/^\s*остаток/i, ''), today)?.to;
    return stockDay === today && labelRange(headers[stockIndex - 1] ?? '', today)?.to === lastSalesWeek(today).to;
  }

  private async writeLive({ range, today, answer, snapshot }: LiveJob): Promise<RunOutcome> {
    const { table } = snapshot;
    const sold = ownProducts({ table, names: answer.names, pieces: answer.sales });
    const left = ownProducts({ table, names: answer.names, pieces: answer.stock });
    const plan = buildPlan({ table, sales: sold.own, stock: left.own });
    const totals = { counted: [...answer.places.values()].reduce((sum, one) => sum + one, 0), declared: undefined, blank: [] };
    const live = { places: answer.places, otherSold: sold.other };
    const stops = [...checkLive({ plan, table, places: answer.places, mayBeEmpty: MAY_BE_EMPTY }), ...checkBefore({ plan, sales: sold.own, stock: left.own, totals })];
    if (stops.length > 0) return stoppedRun(stops);
    const { columns, errors } = await this.writer.savePlan({ snapshot, plan, labels: { period: rangeLabel(range), stockDate: rangeLabel({ from: today, to: today }) } });
    return { text: formatReport({ plan, columns, checks: { totals, errors, onecLines: [], live } }), written: true };
  }

  /** Runs the job once and gives the report text. 1C is read first, because it is slow and the rows of the sheet can move. */
  async runLive(asked?: DayRange): Promise<RunOutcome> {
    const today = todayNumber();
    const range = asked ?? lastSalesWeek(today);
    const period = rangeLabel(range);
    if (range.to > today) return notWritten(FUTURE_TEXT.replace('{period}', period));
    const answer = await this.onec.readNumbers({ from: isoDay(range.from), to: isoDay(range.to), stockDay: isoDay(today) });
    if (answer.sales.size === 0) return notWritten(NO_SALES.replace('{period}', period));
    const snapshot = await this.writer.readSheet();
    const last = snapshot.headers[snapshot.stockIndex - 1] ?? '';
    if (overlapsLast({ header: last, range, today })) return notWritten(OVERLAP_TEXT.replace('{period}', period).replace('{last}', last.trim()));
    return this.writeLive({ range, today, answer, snapshot });
  }
}

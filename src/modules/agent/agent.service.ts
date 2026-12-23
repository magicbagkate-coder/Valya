import { Injectable, Logger } from '@nestjs/common';

import type { PlanResult, ReportColumns, TableRow } from '@/modules/report';

import { MemoryService } from '@/modules/memory';
import { buildPlan, checkBefore, checkWrite, formatReport, loadRows, readSales, readStock, stockTotals } from '@/modules/report';
import { SheetService } from '@/modules/sheet';
import { OnecChecker } from './onecChecker';

/** The two 1C files and the labels that the user gave. */
export type RunInput = { chatId: number; sales: Buffer; stock: Buffer; period: string; stockDate: string };

/** What the run says to the user, and if it really wrote to the table. If it did not, the bot keeps the files so that one wrong file can be replaced. */
export type RunOutcome = { text: string; written: boolean };

const BUSY_TEXT = 'Сейчас идёт другая запись в таблицу. Пришли файлы ещё раз через минуту.';
const EMPTY_TEXT = 'Не нашёл строк с артикулами в файле {name}. Проверь, что это нужный файл. Ничего не записал.';
const STOP_TEXT = '⛔ Проверка до записи не прошла, в таблицу ничего не записал:';


const notWritten = (text: string): RunOutcome => ({ text, written: false });

/** Runs the whole job: read the files, read the sheet, build the plan, check that everything adds up, write it, read the sheet again to check it, compare it with 1C, and return the report text. */
@Injectable()
export class AgentService {
  private readonly log = new Logger('Agent');
  private busy = false;

  constructor(
    private readonly sheet: SheetService,
    private readonly memory: MemoryService,
    private readonly onec: OnecChecker,
  ) {}

  /** Writes the sales and the stock to the sheet. One run at a time. */
  async runReport(input: RunInput): Promise<RunOutcome> {
    if (this.busy) return notWritten(BUSY_TEXT);
    this.busy = true;
    try {
      return await this.runOnce(input);
    } finally {
      this.busy = false;
    }
  }

  // The numbers are already in the sheet here, so a failed check must not look like a failed write.
  private async findErrors(job: { plan: PlanResult; before: TableRow[]; columns: ReportColumns }): Promise<string[] | undefined> {
    try {
      const errors = checkWrite({ plan: job.plan, before: job.before, after: await this.sheet.readWritten(job.columns) });
      if (errors.length > 0) this.log.warn(`The check after the write found ${errors.length} errors, the first: ${errors[0]}`);
      return errors;
    } catch (error) {
      this.log.error(`The check after the write failed: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  private async runOnce(input: RunInput): Promise<RunOutcome> {
    const sales = readSales(await loadRows(input.sales));
    const stockRows = await loadRows(input.stock);
    const stock = readStock(stockRows);
    if (sales.size === 0) return notWritten(EMPTY_TEXT.replace('{name}', 'продаж'));
    if (stock.size === 0) return notWritten(EMPTY_TEXT.replace('{name}', 'остатков'));
    const snapshot = await this.sheet.readSnapshot();
    const plan = buildPlan({ table: snapshot.table, sales, stock });
    const totals = stockTotals(stockRows);
    const stops = checkBefore({ plan, sales, stock, totals });
    if (stops.length > 0) return notWritten([STOP_TEXT, ...stops.map((line) => `• ${line}`)].join('\n'));
    const columns = await this.sheet.writePlan(snapshot, plan, { period: input.period, stockDate: input.stockDate });
    const errors = await this.findErrors({ plan, before: snapshot.table, columns });
    const onecLines = await this.onec.findDifferences({ plan, table: snapshot.table, period: input.period, stockDate: input.stockDate });
    const report = formatReport({ plan, columns, checks: { totals, errors, onecLines } });
    // Only a real report is kept for the chat, not a refusal.
    this.memory.saveReport(input.chatId, report);
    return { text: report, written: true };
  }
}

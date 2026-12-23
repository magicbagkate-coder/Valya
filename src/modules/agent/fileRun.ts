import { Injectable } from '@nestjs/common';

import type { RunOutcome } from './runOutcome';

import { buildPlan, checkBefore, formatReport, loadRows, readSales, readStock, stockTotals } from '@/modules/report';
import { OnecChecker } from './onecChecker';
import { notWritten, stoppedRun } from './runOutcome';
import { TableWriter } from './tableWriter';

/** The two 1C files and the labels that the user gave. */
export type RunInput = { chatId: number; sales: Buffer; stock: Buffer; period: string; stockDate: string };

const EMPTY_TEXT = 'Не нашёл строк с артикулами в файле {name}. Проверь, что это нужный файл. Ничего не записал.';

/** The run with two files: read the files and the sheet, build the plan, check that everything adds up, write it, check the sheet, and compare it with 1C. */
@Injectable()
export class FileRun {
  constructor(
    private readonly writer: TableWriter,
    private readonly onec: OnecChecker,
  ) {}

  /** Runs the job once and gives the report text. */
  async runFiles(input: RunInput): Promise<RunOutcome> {
    const sales = readSales(await loadRows(input.sales));
    const stockRows = await loadRows(input.stock);
    const stock = readStock(stockRows);
    if (sales.size === 0) return notWritten(EMPTY_TEXT.replace('{name}', 'продаж'));
    if (stock.size === 0) return notWritten(EMPTY_TEXT.replace('{name}', 'остатков'));
    const snapshot = await this.writer.readSheet();
    const plan = buildPlan({ table: snapshot.table, sales, stock });
    const totals = stockTotals(stockRows);
    const stops = checkBefore({ plan, sales, stock, totals });
    if (stops.length > 0) return stoppedRun(stops);
    const labels = { period: input.period, stockDate: input.stockDate };
    const { columns, errors } = await this.writer.savePlan({ snapshot, plan, labels });
    const onecLines = await this.onec.findDifferences({ plan, table: snapshot.table, ...labels });
    return { text: formatReport({ plan, columns, checks: { totals, errors, onecLines } }), written: true };
  }
}

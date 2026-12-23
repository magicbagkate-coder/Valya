import { Injectable, Logger } from '@nestjs/common';

import type { PlanResult, TableRow } from '@/modules/report';

import { clockDay, labelRange } from '@/modules/analysis';
import { OnecService } from '@/modules/onec';
import { clockText } from '@/modules/reminder';
import { compareOnec } from '@/modules/report';

const DAY_MS = 86_400_000;

type CheckJob = { plan: PlanResult; table: TableRow[]; period: string; stockDate: string };

const isoDay = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** The third check: compares what the bot wrote from the files with 1C. It never changes the table. */
@Injectable()
export class OnecChecker {
  private readonly log = new Logger('OnecChecker');

  constructor(private readonly onec: OnecService) {}

  /** Gives one line for each difference, or nothing if 1C did not answer. The table is already written then, so a failure is not an exception. */
  async findDifferences(job: CheckJob): Promise<string[] | undefined> {
    try {
      const today = clockDay(clockText(Date.now())) ?? 0;
      const sold = labelRange(job.period, today);
      const left = labelRange(job.stockDate, today);
      if (!sold || !left) throw new Error(`The labels "${job.period}" and "${job.stockDate}" are not dates.`);
      const onec = await this.onec.readNumbers({ from: isoDay(sold.from), to: isoDay(sold.to), stockDay: isoDay(left.to) });
      return compareOnec({ table: job.table, plan: job.plan, onec });
    } catch (error) {
      this.log.warn(`The check with 1C failed: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }
}

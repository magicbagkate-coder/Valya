import { Injectable, Logger } from '@nestjs/common';

import type { PlanResult, ReportColumns, TableRow } from '@/modules/report';
import type { SheetSnapshot } from '@/modules/sheet';

import { checkWrite } from '@/modules/report';
import { SheetService } from '@/modules/sheet';

type WriteJob = { snapshot: SheetSnapshot; plan: PlanResult; labels: { period: string; stockDate: string } };

/** What was written and what the check after the write found (nothing if the sheet could not be read again). */
export type WriteResult = { columns: ReportColumns; errors: string[] | undefined };

/** Writes a plan to the sheet and reads the sheet again to check it. */
@Injectable()
export class TableWriter {
  private readonly log = new Logger('TableWriter');

  constructor(private readonly sheet: SheetService) {}

  /** Reads the sheet as it is now. */
  async readSheet(): Promise<SheetSnapshot> {
    return this.sheet.readSnapshot();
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

  /** Writes the plan, then checks every cell. */
  async savePlan({ snapshot, plan, labels }: WriteJob): Promise<WriteResult> {
    const columns = await this.sheet.writePlan(snapshot, plan, labels);
    return { columns, errors: await this.findErrors({ plan, before: snapshot.table, columns }) };
  }
}

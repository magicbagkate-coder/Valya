import { Injectable } from '@nestjs/common';

import type { AnalysisPeriod } from './analysisPeriod';

import { SheetService } from '@/modules/sheet';
import { clockText } from '@/modules/reminder';
import { analyzeRows } from './analyzeRows';
import { staleNotice } from './dataAge';
import { clockDay } from './dates';
import { formatAnalysis } from './formatAnalysis';
import { readAnalysisRows } from './readAnalysisRows';
import { resolveWindow } from './resolveWindow';
import { StaleDataError } from './staleDataError';

const NO_PERIOD = { from: '', to: '' };

const todayDay = (): number => clockDay(clockText(Date.now())) ?? 0;

/** Analyzes the sheet "отчет" by the color rules of the team. The numbers come from code, never from the AI. It changes nothing. */
@Injectable()
export class AnalysisService {
  constructor(private readonly sheet: SheetService) {}

  /** An empty text if the table has data of the last days, or else the message that asks the team for new data. */
  async readStaleNotice(): Promise<string> {
    const grid = await this.sheet.readGrid();
    return staleNotice(grid[0]?.cells ?? [], todayDay());
  }

  /**
   * Reads the sheet and gives the text of the analysis. Without a period it counts the last two sales columns.
   * With a period ("from" and "to" as days like "2026-11-18") it counts the sales and the Reels of that time frame.
   * An unreadable period is an error with a plain message.
   * Old data is a StaleDataError: the code never analyzes it.
   */
  async buildReport(period: AnalysisPeriod = NO_PERIOD): Promise<string> {
    const today = todayDay();
    const window = resolveWindow({ period, today });
    const grid = await this.sheet.readGrid();
    const notice = staleNotice(grid[0]?.cells ?? [], today);
    if (notice) throw new StaleDataError(notice);
    return formatAnalysis(analyzeRows(readAnalysisRows({ grid, today, window })));
  }
}

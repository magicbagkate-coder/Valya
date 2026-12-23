import { Injectable, Logger } from '@nestjs/common';

import { AgentService } from '@/modules/agent';
import { AnalysisService } from '@/modules/analysis';

/** update: the report of the write, or why it failed (empty if nothing was done). notice: why the analysis is not allowed (empty if the data is fresh). */
export type WeeklyResult = { update: string; written: boolean; notice: string };

/** Prepares the data before the weekly analysis: takes the last sales week and the stock from 1C, then looks at the age of the data. */
@Injectable()
export class WeeklyData {
  private readonly log = new Logger('WeeklyData');

  constructor(
    private readonly agent: AgentService,
    private readonly analysis: AnalysisService,
  ) {}

  // A failure of 1C must not stop the weekly analysis: the team can still send files.
  private async updateTable(chatId: number): Promise<{ text: string; written: boolean }> {
    try {
      if (await this.agent.isFresh()) return { text: '', written: false };
      return await this.agent.runOnec({ chatId });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log.warn(`The weekly update from 1C failed: ${message}`);
      return { text: `Не получилось взять данные из 1С: ${message}`, written: false };
    }
  }

  /** Updates the table if it does not have the data of today. */
  async prepareData(chatId: number): Promise<WeeklyResult> {
    const { text, written } = await this.updateTable(chatId);
    return { update: text, written, notice: await this.analysis.readStaleNotice() };
  }
}

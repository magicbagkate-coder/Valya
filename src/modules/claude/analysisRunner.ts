import { Injectable } from '@nestjs/common';

import type { AnalyzeRequest } from './analyzeRequest';

import { StaleDataError } from '@/modules/analysis';
import { MemoryService } from '@/modules/memory';
import { contextReport, displayReport } from './fullReport';
import { TableAdvisor } from './tableAdvisor';

/** Runs the analysis of the table that Claude asked for and saves it for the chat, so that Claude can answer questions about it later. */
@Injectable()
export class AnalysisRunner {
  constructor(
    private readonly advisor: TableAdvisor,
    private readonly memory: MemoryService,
  ) {}

  /** Gives the text for the chat. A failure becomes a short text and not an exception. */
  async runAnalysis(job: { chatId: number; request: AnalyzeRequest }): Promise<string> {
    try {
      const full = await this.advisor.buildFullReport(job.request);
      this.memory.saveAnalysis({ chatId: job.chatId, text: contextReport(full) });
      return displayReport(full);
    } catch (error) {
      if (error instanceof StaleDataError) return error.message;
      return `Не получилось проанализировать таблицу: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
}

import { Injectable } from '@nestjs/common';

import type { RunInput } from './fileRun';
import type { OnecInput } from './onecRun';
import type { RunOutcome } from './runOutcome';

import { MemoryService } from '@/modules/memory';
import { FileRun } from './fileRun';
import { OnecRun } from './onecRun';
import { notWritten } from './runOutcome';

const BUSY_TEXT = 'Сейчас идёт другая запись в таблицу. Повтори через минуту.';

/** Writes the sales and the stock to the sheet, from two files or directly from 1C. One run at a time. */
@Injectable()
export class AgentService {
  private busy = false;

  constructor(
    private readonly files: FileRun,
    private readonly live: OnecRun,
    private readonly memory: MemoryService,
  ) {}

  private async runAlone(chatId: number, task: () => Promise<RunOutcome>): Promise<RunOutcome> {
    if (this.busy) return notWritten(BUSY_TEXT);
    this.busy = true;
    try {
      const outcome = await task();
      // Only a real report is kept for the chat, not a refusal.
      if (outcome.written) this.memory.saveReport(chatId, outcome.text);
      return outcome;
    } finally {
      this.busy = false;
    }
  }

  /** Writes the numbers of the two files. */
  async runReport(input: RunInput): Promise<RunOutcome> {
    return this.runAlone(input.chatId, () => this.files.runFiles(input));
  }

  /** Writes the numbers that 1C has. No files are necessary. */
  async runOnec(input: OnecInput): Promise<RunOutcome> {
    return this.runAlone(input.chatId, () => this.live.runLive(input.range));
  }

  /** Tells if the sheet already has the data of today, so that the weekly run does not write it again. */
  async isFresh(): Promise<boolean> {
    return this.live.isFresh();
  }
}

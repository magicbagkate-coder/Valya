import { Injectable, Logger } from '@nestjs/common';
import { Api } from 'grammy';

import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { FullReport } from '@/modules/claude';

import { appEnv } from '@/config/appEnv';
import { dueReportDate } from '@/modules/analysis';
import { contextReport, displayReport, TableAdvisor } from '@/modules/claude';
import { MemoryService } from '@/modules/memory';
import { clockText } from '@/modules/reminder';
import { splitMessage } from './splitMessage';
import { WeeklyData } from './weeklyData';

// How often the bot looks at the clock.
const TICK_MS = 60_000;
// With old data the bot looks at the table again after this time.
const STALE_WAIT_MS = 600_000;

/** Sends the analysis of the table, with the conclusions of Claude, to the team chat every Wednesday at 10:00 Kyiv time. Each chat gets it once a day.
 * First it takes the last sales week and the stock from 1C. If that does not work and the data is old, it asks the team for new files, once a day, and sends the analysis when the data is in the table.
 */
@Injectable()
export class AnalysisSender implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('AnalysisSender');
  private ticker?: NodeJS.Timeout;
  private sending = false;
  private retryAt = 0;
  private readonly asked = new Set<string>();

  constructor(
    private readonly advisor: TableAdvisor,
    private readonly memory: MemoryService,
    private readonly weekly: WeeklyData,
  ) {}

  onModuleInit(): void {
    if (!appEnv.telegramToken) return;
    const api = new Api(appEnv.telegramToken);
    this.ticker = setInterval(() => void this.sendRound(api), TICK_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.ticker);
  }

  // The chats of the setting, or all chats that talk with the bot.
  private targetChats(): number[] {
    return appEnv.analysisChatIds.length > 0 ? appEnv.analysisChatIds : this.memory.listChats();
  }

  private async sendToChat(job: { api: Api; chatId: number; full: FullReport; date: string }): Promise<void> {
    try {
      for (const part of splitMessage(displayReport(job.full))) await job.api.sendMessage(job.chatId, part);
      this.memory.saveAnalysis({ chatId: job.chatId, text: contextReport(job.full), date: job.date });
    } catch (error) {
      this.log.warn(`The analysis was not sent to chat ${job.chatId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // The write is done here, so a failed message must not stop the analysis.
  private async sendUpdate(job: { api: Api; chatIds: number[] }, text: string): Promise<void> {
    for (const chatId of job.chatIds) {
      try {
        for (const part of splitMessage(text)) await job.api.sendMessage(chatId, part);
        this.memory.saveReport(chatId, text);
      } catch (error) {
        this.log.warn(`The update report was not sent to chat ${chatId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  private async askForData(job: { api: Api; chatIds: number[]; notice: string; date: string }): Promise<void> {
    this.retryAt = Date.now() + STALE_WAIT_MS;
    for (const chatId of job.chatIds.filter((id) => !this.asked.has(`${id}:${job.date}`))) {
      await job.api.sendMessage(chatId, job.notice);
      this.asked.add(`${chatId}:${job.date}`);
    }
  }

  private async sendReport(job: { api: Api; chatIds: number[]; date: string }): Promise<void> {
    const { update, notice, written } = await this.weekly.prepareData(job.chatIds[0] ?? 0);
    if (notice) {
      await this.askForData({ ...job, notice: [update, notice].filter((part) => part !== '').join('\n\n') });
      return;
    }
    if (written) await this.sendUpdate(job, update);
    const full = await this.advisor.buildFullReport();
    for (const chatId of job.chatIds) await this.sendToChat({ api: job.api, chatId, full, date: job.date });
  }

  // One round at a time. A chat that already got the analysis today is skipped. A failed chat gets another try in a minute.
  private async sendRound(api: Api): Promise<void> {
    const date = dueReportDate(clockText(Date.now()));
    if (!date || this.sending || Date.now() < this.retryAt) return;
    const waiting = this.targetChats().filter((chatId) => this.memory.loadAnalysisDate(chatId) !== date);
    if (waiting.length === 0) return;
    this.sending = true;
    try {
      await this.sendReport({ api, chatIds: waiting, date });
    } catch (error) {
      this.log.warn(`The weekly analysis failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.sending = false;
    }
  }
}

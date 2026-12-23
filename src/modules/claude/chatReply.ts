import type { AdRow } from '@/modules/ads';
import type { ReminderRequest } from '@/modules/reminder';
import type { Hints } from '@/modules/report';
import type { AnalyzeRequest } from './analyzeRequest';
import type { OnecRequest } from './readOnecRequest';

/**
 * What Claude said and what it asked the code to do.
 * labels: the period and the date for the table. reminders: reminders to set. cancels: numbers of reminders to cancel.
 * skipped: how many reminders the code could not read, for example because the time was unclear.
 * analyze: Claude asked for the analysis of the table, with its time frame (empty "from" means no frame) and the question of the user. report: the text of that analysis, filled in by the code.
 * ads: the checked daily ad reports to write to the sheet "Реклама". adsSkipped: how many ad reports the code could not read.
 * update: Claude asked to write fresh numbers from 1C to the table. The bot runs it after the answer.
 */
export type ChatReply = {
  text: string;
  labels: Hints;
  reminders: ReminderRequest[];
  cancels: number[];
  skipped: number;
  analyze: AnalyzeRequest | undefined;
  report: string;
  ads: AdRow[];
  adsSkipped: number;
  update: OnecRequest | undefined;
};

import { Injectable, Logger } from '@nestjs/common';

import type { AdRow } from '@/modules/ads';

import { AdsSheetService } from '@/modules/sheet';

const dayText = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}`;

/** Writes the ad reports that Claude checked to the sheet "Реклама" and tells the chat the exact result. */
@Injectable()
export class AdSaver {
  private readonly log = new Logger(AdSaver.name);

  constructor(private readonly sheet: AdsSheetService) {}

  /** Gives a note for the chat, or an empty text if there was nothing to save. */
  async saveReports(input: { rows: AdRow[]; skipped: number }): Promise<string> {
    const failed = input.skipped > 0 ? 'Отчёт по рекламе не записан: не понятны дата или аккаунт. Уточни их.' : '';
    if (input.rows.length === 0) return failed;
    try {
      const result = await this.sheet.saveRows(input.rows);
      const days = input.rows.map((row) => `${dayText(row.date)} (${row.account}-й)`).join(', ');
      const done = `📊 Записала в «Реклама»: ${days}. Новых строк: ${result.added}, заменено: ${result.replaced}.`;
      return [done, failed].filter((part) => part !== '').join('\n');
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.log.warn(`Ad report not saved: ${reason}`);
      return `Не получилось записать отчёт в «Реклама»: ${reason}`;
    }
  }
}

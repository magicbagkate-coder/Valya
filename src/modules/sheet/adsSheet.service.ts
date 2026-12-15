import { Injectable } from '@nestjs/common';

import type { AdRow } from '@/modules/ads';

import { appEnv } from '@/config/appEnv';
import { AD_HEADERS, AD_SHEET_TITLE, adCells } from '@/modules/ads';
import { columnLetter } from './columnLetter';
import { createSheetClient } from './sheetClient';

const LAST_COLUMN = columnLetter(AD_HEADERS.length - 1);
const FIRST_DATA_ROW = 2;

const rowKey = (date: string, account: number): string => `${date}|${account}`;

// The line of a key in the sheet. A new key is added to the list, so the next new key gets the next line.
function placeOf(keys: string[], key: string): { line: number; isNew: boolean } {
  const found = keys.indexOf(key);
  if (found >= 0) return { line: found + FIRST_DATA_ROW, isNew: false };
  keys.push(key);
  return { line: keys.length - 1 + FIRST_DATA_ROW, isNew: true };
}

/** Writes the daily ad reports to the sheet "Реклама". It creates the sheet if it is missing and it never touches another sheet. */
@Injectable()
export class AdsSheetService {
  private readonly client = createSheetClient(appEnv.googleKeyPath);

  private requireSheetId(): string {
    if (!appEnv.sheetId) throw new Error('SHEET_ID is not set in .env.');
    return appEnv.sheetId;
  }

  private async ensureSheet(spreadsheetId: string): Promise<void> {
    const meta = await this.client.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties.title' });
    if (meta.data.sheets?.some((sheet) => sheet.properties?.title === AD_SHEET_TITLE)) return;
    const properties = { title: AD_SHEET_TITLE, gridProperties: { frozenRowCount: 1 } };
    await this.client.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [{ addSheet: { properties } }] } });
    await this.client.spreadsheets.values.update({
      spreadsheetId,
      range: `'${AD_SHEET_TITLE}'!A1:${LAST_COLUMN}1`,
      valueInputOption: 'RAW',
      requestBody: { values: [AD_HEADERS] },
    });
  }

  // The key of each data row (date and account) tells where a report is already written.
  private async readKeys(spreadsheetId: string): Promise<string[]> {
    const response = await this.client.spreadsheets.values.get({ spreadsheetId, range: `'${AD_SHEET_TITLE}'!A${FIRST_DATA_ROW}:B` });
    return (response.data.values ?? []).map((cells: unknown[]) => rowKey(String(cells[0] ?? '').trim(), Number(cells[1])));
  }

  /**
   * Writes the rows. A report of a day and an account that is already there replaces that row; the other rows are added at the end.
   * If the same day and account come twice in one call, the last one wins. It gives how many rows were added and how many were replaced.
   */
  async saveRows(rows: AdRow[]): Promise<{ added: number; replaced: number }> {
    const spreadsheetId = this.requireSheetId();
    await this.ensureSheet(spreadsheetId);
    const keys = await this.readKeys(spreadsheetId);
    const latest = new Map(rows.map((row) => [rowKey(row.date, row.account), row]));
    const places = [...latest].map(([key, row]) => ({ row, ...placeOf(keys, key) }));
    const updates = places.map((place) => ({ range: `'${AD_SHEET_TITLE}'!A${place.line}:${LAST_COLUMN}${place.line}`, values: [adCells(place.row)] }));
    const replaced = places.filter((place) => !place.isNew).length;
    // eslint-disable-next-line id-denylist -- The Google Sheets API names this field data.
    await this.client.spreadsheets.values.batchUpdate({ spreadsheetId, requestBody: { valueInputOption: 'RAW', data: updates } });
    return { added: updates.length - replaced, replaced };
  }
}

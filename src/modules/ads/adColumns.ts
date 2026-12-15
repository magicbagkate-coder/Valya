/** The number columns of the sheet "Реклама", in the order of the sheet. The dashboard reads the columns by these headers, so never rename them. */
export const AD_NUMBER_COLUMNS = [
  { key: 'leadsAll', header: 'Лиды все' },
  { key: 'leadPrice', header: 'Цена лида $' },
  { key: 'targetLeads', header: 'Целевые лиды' },
  { key: 'targetPrice', header: 'Цена Ц лида $' },
  { key: 'sales', header: 'Продажи' },
  { key: 'targetConversion', header: 'Конверсия Ц %' },
  { key: 'buyerPrice', header: 'Цена покупателя $' },
  { key: 'adBudget', header: 'Бюджет реклама $' },
  { key: 'otherCosts', header: 'Прочие расходы $' },
  { key: 'himawariBudget', header: 'Химавари бюджет $' },
  { key: 'himawariSales', header: 'Химавари продажи' },
  { key: 'bagsBudget', header: 'Сумки бюджет $' },
  { key: 'bagsSales', header: 'Сумки продажи' },
  { key: 'polandBudget', header: 'Польша $' },
  { key: 'polandSales', header: 'Польша продажи' },
] as const;

export type AdNumberKey = (typeof AD_NUMBER_COLUMNS)[number]['key'];

/** The header row of the sheet "Реклама", exactly as the dashboard expects it. */
export const AD_HEADERS: string[] = ['Дата', 'Аккаунт', ...AD_NUMBER_COLUMNS.map((column) => column.header), 'Примечание'];

export const AD_SHEET_TITLE = 'Реклама';

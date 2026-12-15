const numberField = (description: string): { type: 'number'; description: string } => ({ type: 'number', description });

/** The tool that lets Claude write one checked daily ad report to the sheet "Реклама". The dashboard of the director reads that sheet. */
export const AD_TOOL = {
  name: 'save_ad_report',
  description:
    'Write one daily ad report ("Отчёт по продажам (1-й/2-й аккаунт) за ДД.ММ") to the sheet "Реклама", one row for one day and one account. Call it after you checked the report. If the same day and account come again, the row is replaced, so send the corrected report again. One call per report. Numbers only, without $, шт, %. A value that the report does not have is left out.',
  input_schema: {
    type: 'object' as const,
    properties: {
      date: { type: 'string', description: 'The day of the report in the style YYYY-MM-DD, for example 2026-12-14. Take the year from today.' },
      account: { type: 'number', description: '1 or 2, the number of the account.' },
      leadsAll: numberField('Лиды все: "вход все Лиды".'),
      leadPrice: numberField('Цена лида in dollars.'),
      targetLeads: numberField('Целевые лиды: "цел Лиды".'),
      targetPrice: numberField('Цена Ц лида in dollars.'),
      sales: numberField('Продажи: the number after "продаж" as the report says it.'),
      targetConversion: numberField('Конверсия Ц in percent, for example 14.81 (the second "конверсия" of the report, of the target leads).'),
      buyerPrice: numberField('Цена покупателя in dollars.'),
      adBudget: numberField('Бюджет реклама in dollars: the ad spend. Without the other costs and without Poland.'),
      otherCosts: numberField('Прочие расходы in dollars: the costs that are not ads, for example "Влад + СММ".'),
      himawariBudget: numberField('Химавари бюджет in dollars (a part of the ad spend).'),
      himawariSales: numberField('Химавари продажи.'),
      bagsBudget: numberField('Сумки бюджет in dollars (a part of the ad spend).'),
      bagsSales: numberField('Сумки продажи.'),
      polandBudget: numberField('Польша in dollars. It is never a part of adBudget.'),
      polandSales: numberField('Польша продажи.'),
      note: { type: 'string', description: 'A short note: what you corrected or assumed, for example "39шт принято за 39 $". Empty if nothing.' },
    },
    required: ['date', 'account'],
  },
};

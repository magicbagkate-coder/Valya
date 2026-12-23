/** The tool that lets Claude start the update of the sheet "отчет" directly from 1C. The code reads, checks, and writes. */
export const ONEC_TOOL = {
  name: 'update_from_1c',
  description:
    'Write fresh sales and stock from 1C to the sheet "отчет", without files. Use it only when the user asks to update the table ("обнови таблицу", "возьми данные из 1С", "подтяни остатки", "занеси продажи"). Without days the code takes the last full sales week (Wednesday to Tuesday); the stock is always the stock of now. Give from and to only when the user names the sales days.',
  input_schema: {
    type: 'object' as const,
    properties: {
      from: { type: 'string', description: 'First day of the sales, "YYYY-MM-DD". Leave out if the user names no days.' },
      to: { type: 'string', description: 'Last day of the sales, "YYYY-MM-DD", included. Leave out if the user names no days.' },
    },
  },
};

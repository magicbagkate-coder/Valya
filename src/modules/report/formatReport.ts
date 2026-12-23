import type { PlanResult, ZeroedRow } from './planResult';
import type { StockTotals } from './stockTotals';

const MAX_LINES = 80;

/** The column names and letters that the report shows. */
export type ReportColumns = {
  salesHeader: string;
  salesColumn: string;
  stockHeader: string;
  stockColumn: string;
  inserted: boolean;
};

/** The run without files: the pieces of each warehouse in 1C, and the sold pieces of products that the table does not have. */
export type LiveSource = { places: Map<string, number>; otherSold: number };

/** The checks: the control sum of the stock file, the errors of the sheet after the write, and the differences with 1C (nothing if the sheet or 1C could not be read). */
export type ReportChecks = { totals: StockTotals; errors: string[] | undefined; onecLines: string[] | undefined; live?: LiveSource };

type ReportInput = { plan: PlanResult; columns: ReportColumns; checks: ReportChecks };

function buildSection(title: string, lines: string[]): string {
  if (lines.length === 0) return `${title}: нет.`;
  const shown = lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES), `…и ещё ${lines.length - MAX_LINES}`] : lines;
  return [`${title} (${lines.length}):`, ...shown].join('\n');
}

function untouchedLines(plan: PlanResult, columns: ReportColumns): string[] {
  return plan.untouched.map((cell) => {
    const column = cell.kind === 'sales' ? columns.salesColumn : columns.stockColumn;
    const old = cell.old === '' ? '' : ` — было: ${cell.old}`;
    return `• ${column}${cell.row} — ${cell.text} — ${cell.reason}${old}`;
  });
}

function placesLine({ places }: LiveSource): string {
  return `✅ Остатки из 1С прочитаны полностью: ${[...places].map(([name, count]) => `${name} ${count}`).join(', ')}.`;
}

function fileLine({ totals, live }: ReportChecks): string {
  if (live) return placesLine(live);
  if (totals.declared === undefined) return 'ℹ️ В файле остатков нет строки «Итого», сумму файла сверить не с чем.';
  return `✅ Файл остатков прочитан полностью: ${totals.counted} шт., как в «Итого».`;
}

function salesLine(plan: PlanResult, live: LiveSource | undefined): string {
  const lost = plan.lostSales.reduce((sum, one) => sum + one.quantity, 0);
  const other = live ? ` Ещё ${live.otherSold} шт. — товары других марок (обувь, рюкзаки, перчатки и т. п.), их в этой таблице нет.` : '';
  return `✅ Продажи сходятся: в ${live ? '1С' : 'файле'} ${plan.salesTotal + lost} шт. = в таблицу ${plan.salesTotal} + без строки в таблице ${lost}.${other}`;
}

function sheetLine(plan: PlanResult, errors: string[] | undefined): string {
  if (!errors) return '⚠️ Записал, но не смог перечитать таблицу для проверки. Посмотри её глазами.';
  if (errors.length > 0) return buildSection('⚠️ После записи нашёл ошибки', errors.map((line) => `• ${line}`));
  return `✅ Таблицу перечитал: все ${plan.salesWrites.size + plan.stockWrites.size} ячеек совпадают с данными 1С.`;
}

function onecLine(lines: string[] | undefined): string {
  if (!lines) return '⚠️ 1С не ответила, сверить с ней не получилось.';
  return lines.length === 0 ? '✅ С 1С всё совпадает.' : `⚠️ С 1С расходится строк: ${lines.length}. Список ниже, таблицу по нему я не менял.`;
}

function headLine({ errors, onecLines, live }: ReportChecks): string {
  if (errors?.length !== 0) return 'Записал, но нужна проверка.';
  if (live) return 'Готово, данные взял прямо из 1С.';
  if (!onecLines) return 'Готово, но с 1С не сверено.';
  return onecLines.length === 0 ? 'Готово, сверено с 1С.' : 'Записал и сверил с 1С, посмотри расхождения.';
}

// A stock that fell more than the sales explain goes first, because a person must look at it.
function zeroedLines(zeroed: ZeroedRow[]): string[] {
  const lineOf = (one: ZeroedRow): string => `строка ${one.row} — ${one.text} — было ${one.old}, продано ${one.sold}`;
  const strange = zeroed.filter((one) => one.old > one.sold);
  const normal = zeroed.filter((one) => one.old <= one.sold);
  return [...strange.map((one) => `• ⚠️ ${lineOf(one)}`), ...normal.map((one) => `• ${lineOf(one)}`)];
}

/** Writes the final message for the user. The tone is short and the lists are by point. */
export function formatReport({ plan, columns, checks }: ReportInput): string {
  const head = [
    headLine(checks),
    `Продажи, колонка «${columns.salesHeader}» (${columns.salesColumn}): ${plan.salesWrites.size} строк, всего ${plan.salesTotal} шт.`,
    `Остатки, колонка «${columns.stockHeader}» (${columns.stockColumn}): ${plan.stockWrites.size} строк, сумма ${plan.stockTotal}.`,
  ];
  if (columns.inserted) head.push('Колонку новой недели вставил перед остатками.');
  const doubts = plan.doubts.map((one) => `• строка ${one.row} — ${one.text} — было ${one.old || 'пусто'}, в 1С есть «${one.similar}», ${one.quantity} шт.`);
  return [
    head.join('\n'),
    ['Проверка до записи:', fileLine(checks), salesLine(plan, checks.live), 'Проверка после записи:', sheetLine(plan, checks.errors), ...(checks.live ? [] : [onecLine(checks.onecLines)])].join('\n'),
    ...(checks.onecLines?.length ? [buildSection('Расхождения с 1С', checks.onecLines.map((line) => `• ${line}`))] : []),
    buildSection('Поставил 0, но похоже на опечатку в артикуле', doubts),
    buildSection('Проданы, но строки в таблице нет', plan.lostSales.map((one) => `• ${one.article} — ${one.quantity} шт.`)),
    buildSection('Не тронул', untouchedLines(plan, columns)),
    buildSection('Остаток стал 0 (⚠️ — продажами не объясняется)', zeroedLines(plan.zeroed)),
    buildSection('Дубли артикулов', plan.duplicates.map((line) => `• ${line}`)),
    `Остатки без строки в таблице: ${plan.stockMissing} арт.`,
  ].join('\n\n');
}

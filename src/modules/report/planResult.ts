/** A stock cell that became 0. "sold" is what the sales file says for the same row. */
export type ZeroedRow = { row: number; text: string; old: number; sold: number };

/** A stock cell that became 0, but the stock file has a similar article without its own row. It can be a typo. */
export type DoubtRow = { row: number; text: string; old: string; similar: string; quantity: number };

/** What the agent will write to the sheet, and what a person must look at. */
export type PlanResult = {
  salesWrites: Map<number, number>;
  stockWrites: Map<number, number>;
  untouched: { kind: 'sales' | 'stock'; row: number; text: string; reason: string; old: string }[];
  zeroed: ZeroedRow[];
  doubts: DoubtRow[];
  duplicates: string[];
  lostSales: { article: string; quantity: number }[];
  stockMissing: number;
  salesTotal: number;
  stockTotal: number;
};

import type { AdNumberKey } from './adColumns';

/** One row of the sheet "Реклама": one day of one account. A number that the report does not have is not in the map. */
export type AdRow = {
  date: string;
  account: 1 | 2;
  numbers: Map<AdNumberKey, number>;
  note: string;
};

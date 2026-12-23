/** What the run says to the user, and if it really wrote to the table. */
export type RunOutcome = { text: string; written: boolean };

const STOP_TEXT = '⛔ Проверка до записи не прошла, в таблицу ничего не записал:';

/** An answer without a write. */
export const notWritten = (text: string): RunOutcome => ({ text, written: false });

/** The answer when the check before the write found errors. */
export const stoppedRun = (stops: string[]): RunOutcome => notWritten([STOP_TEXT, ...stops.map((line) => `• ${line}`)].join('\n'));

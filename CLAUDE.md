# Project: NestJS agent

Stack: Node.js, NestJS, TypeScript. No database. Settings come from `.env` through `dotenv`.

## What the agent does
A Telegram bot writes sales and stock to the sheet "отчет" of a Google table. The main way is directly from 1C (`agent/onecRun.ts`: the chat tool `update_from_1c`, and every Wednesday at 10:00 before the analysis). The second way is two 1C Excel files (`agent/fileRun.ts`). The full spec is the instruction file of the user (agent-sales-stock-instructions.md). Code does the matching and writing. Claude (API) only chats. Rows that the agent cannot match are left alone and listed in the report. A missing article is not an error: skip it. The stock file has only items above 0, so a table article that is not in it gets 0 (never the old number); a possible typo is listed. Two checks: `report/checkBefore.ts` stops the write if the files do not add up (the row "Итого", all sold pieces placed), and `report/checkWrite.ts` compares the sheet, read again after the write, with the files.
- `src/modules/report` - parse files, match articles, build the plan, format the report (pure code, has tests).
- `src/modules/sheet` - Google Sheets read and write.
- `src/modules/onec` - reads sales, returns, and stock from the read-only HTTP service of 1C (`ONEC_*` in `.env`; it answers only to the IP of the server). 1C has the whole shop, so `report/ownProducts.ts` keeps only the brands of the table. `report/checkLive.ts` stops the write if a warehouse is empty or the stock falls by half. After a write from files `agent/onecChecker.ts` compares each row with 1C and lists the differences. The stock file is the sum of five warehouses (`STOCK_PLACES`).
- `src/modules/analysis` - analysis of the sheet "отчет" by row colors (yellow and red = promo, all other = main assortment): sales, stock, published Reels, discount candidates, plan of 70 Reels. Pure code with tests. The analysis can take a time frame (Reels by date, sales by weekly columns). The weekly send is on Wednesday from 10:00 Kyiv time, when the data is fresh. The report has the sales of each week with the trend, the days of stock, a list of running-out products for the buyer, returns, discount candidates in three groups, products kept out of separate Reels for a stock of 1-2, models with several colors, and a content plan ranked by a score (demand, stock, lack of content, trend; the margin is not counted because the table has no price or cost). After the numbers, `claude/tableAdvisor.ts` asks Claude for conclusions and recommendations from the exact report.
- Rule of the team: no analysis without data of the last 3 days (`analysis/dataAge.ts`, the date in the header "остатокДД,ММ"). The weekly send then asks for new files and waits until midnight of Wednesday.
- `src/modules/table` - turns every sheet of the Google table into CSV files (line number, row color name, group, planned mark). Pure code with tests. `claude/tableFiles.service.ts` uploads a fresh copy (at most every 5 minutes) to the code sandbox of Claude, so the chat can answer any question about the whole table with exact code.
- `src/modules/ads` - the sheet "Реклама" (daily ad reports): column list, reading the tool input, cells (pure code with tests). `sheet/adsSheet.service.ts` writes one row per day and account; a repeated report replaces its row. The chat Claude calls the tool `save_ad_report` after it checks a report.
- `src/modules/telegram`, `claude`, `agent` - bot, chat, and the run.
- Secrets are in `.env` and `google-key.json` (never commit).

## Rules
- Read `docs/rules/README.md` before you write code. Each rule has one file in `docs/rules/`.
- Use only the things that the rule lists as allowed.
- Import with the alias `@/` (it is `src/`). Do not use `../`.
- Read `process.env` in `src/config/appEnv.ts` only. Add each new variable to `.env.example`.
- Put each feature in `src/modules/<name>/`. Other modules import it only through its `index.ts`.
- Write code, comments, and commit messages in English (STE).

## Checks
- A hook runs ESLint with `--fix` after each edit of a `.ts` file. Fix each error that stays.
- Before you finish a task, run `npm run check`. It runs typecheck, lint, the tool tests, and the unit tests.
- Do not turn off a rule. If a rule is wrong for one line, use `eslint-disable-next-line <rule> -- <reason>`.
- Never commit `.env`.

## Commands
- `npm run start:dev` - Starts the server with reload.
- `npm run build` - Builds to `dist/`.
- `npm run lint:fix` - Fixes what the linter can fix and shows the rest.
- `npm run check` - Typecheck, lint, and tests of the lint tools.

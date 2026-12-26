# Copy-trading bot

Follows one trader over the Kopyon stream (`positionEvents`) and turns each change into the order that mirrors it at your size: opening or adding buys a long or sells a short, cutting or closing reduces.

It starts in dry run and only logs the orders. To trade, replace `mirror()` in [src/bot.ts](src/bot.ts) with your exchange's client (for example [ccxt](https://github.com/ccxt/ccxt)) and set `DRY_RUN=false`. Test with small sizes first: copying a trader can lose money.

```sh
npm install
cp .env.example .env   # add your key, the source and the trader id
node --env-file=.env node_modules/.bin/tsx src/bot.ts
```

The stream needs a paid plan. Any source with `positionEvents` works; [this table](https://kopyon.com/api/data/open-positions/) lists them and what each one needs. Find trader ids with the `traders` route of the same source.

```
Dry run: orders are logged, not placed
Following W7P1x1K/RzCXaeQyyiXzlg== on bybit-copy-trading, read every 5s
Trader holds 3 positions; mirroring changes from now on
[dry run] BUY 0.25 ETHUSDT (trader increased)
[dry run] SELL 0.1 BTCUSDT reduce-only (trader closed)
```

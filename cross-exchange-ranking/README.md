# Cross-exchange ranking

Compares the top copy-trading leaders of Binance, Bybit, Bitget and Hyperliquid in one table: the best 30-day ROI of each exchange, keeping only those whose maximum drawdown stays under a cap and whose profit clears a floor, so small accounts with a huge percentage on a few dollars do not fill it. Every source answers in the same shape, so the only difference between exchanges is the route and its query.

```sh
npm install
KOPYON_API_KEY=your_key MAX_DRAWDOWN=0.25 MIN_PNL=10000 PER_EXCHANGE=5 npx tsx src/ranking.ts
```

It runs without a key too, at 10 calls a day per route and IP. ROI and drawdown are fractions on every source, so 0.25 means 25%; PnL is in the source's currency, USDT or USDC. Exchanges do not all publish the same figures on their boards (Bybit has no PnL there, Hyperliquid no drawdown), so each filter applies only where the figure exists and the table shows a dash elsewhere.

To add a source, call its `traders` route with the query [its page](https://kopyon.com/api/data/trader-leaderboards/) lists. Use `performance` for one trader's 7, 30 or 90-day numbers and `positionHistory` for their closed trades.

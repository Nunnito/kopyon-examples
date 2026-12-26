# Kopyon API examples

Three small programs built on the [Kopyon API](https://kopyon.com/api/), which serves public trader data from 16 crypto sources (Binance, Hyperliquid, OKX, Bybit, Bitget, Gate, BingX, MEXC, KuCoin, HTX, BloFin and dYdX) in one JSON format.

| Example | Language | What it does |
|---|---|---|
| [copy-trading-bot](copy-trading-bot/) | TypeScript | Follows a trader over the stream and works out the order that mirrors each change |
| [cross-exchange-ranking](cross-exchange-ranking/) | TypeScript | Ranks the top traders of four exchanges in one table, with a drawdown cap |
| [telegram-alerts](telegram-alerts/) | Python | Receives signed webhooks and posts each opened, changed or closed position to Telegram |

They use the official SDKs:

```sh
npm install @kopyon/api   # TypeScript
pip install kopyon-api    # Python
```

## API key

Get a key at [console.kopyon.com](https://console.kopyon.com). The free plan allows 10,000 requests a month over REST, which is enough for the ranking. The stream and webhooks, used by the bot and the alerts, need a paid plan; see [pricing](https://kopyon.com/pricing.md).

Without a key, REST calls still work at 10 a day per route and IP, enough to try the ranking once.

## Links

- API reference: https://kopyon.com/docs/
- Every kind of trader data: https://kopyon.com/api/data/
- MCP server for AI agents: `https://api.kopyon.com/mcp`, listed in the official MCP registry as `com.kopyon/api`

## License

MIT

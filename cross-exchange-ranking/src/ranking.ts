// Compares the top copy-trading leaders of four exchanges in one table: the best 30-day ROI of each, with a cap
// on drawdown and a floor on profit, so tiny accounts with a huge percentage on a few dollars do not fill it.
// Every source answers in the same shape, so each fetch below only differs in its route and query.
import { createKopyonClient } from "@kopyon/api";

type Row = {
  source: string;
  name: string;
  traderId: string;
  roi?: number;
  pnl?: number;
  maxDrawdown?: number;
  winRate?: number;
};

// Without a key the API still answers, at 10 calls a day per route and IP.
const kopyon = createKopyonClient({ apiKey: process.env.KOPYON_API_KEY ?? "" });
const maxDrawdown = Number(process.env.MAX_DRAWDOWN ?? "0.3");
// In the source's PnL currency, USDT or USDC.
const minPnl = Number(process.env.MIN_PNL ?? "10000");
const perExchange = Number(process.env.PER_EXCHANGE ?? "5");

async function fetchAll(): Promise<Row[]> {
  const [binance, bybit, bitget, hyperliquid] = await Promise.all([
    kopyon.GET("/v5/binance-copy-trading/traders", {
      params: { query: { period: "30D", sortBy: "roi", order: "DESC", rows: 20 } },
    }),
    kopyon.GET("/v5/bybit-copy-trading/traders", { params: { query: { period: "30D", sortBy: "roi", rows: 20 } } }),
    kopyon.GET("/v5/bitget-copy-trading/traders", { params: { query: { period: "30D", sortBy: "roi", rows: 20 } } }),
    kopyon.GET("/v5/hyperliquid/traders", { params: { query: { period: "30D", sortBy: "roi", rows: 20 } } }),
  ]);
  const rows: Row[] = [];
  const add = (source: string, answer: { data?: { data: { traders: Omit<Row, "source">[] } }; error?: unknown }) => {
    if (answer.error) console.warn(`${source}: ${JSON.stringify(answer.error)}`);
    for (const trader of answer.data?.data.traders ?? []) rows.push({ ...trader, source });
  };
  add("Binance", binance);
  add("Bybit", bybit);
  add("Bitget", bitget);
  add("Hyperliquid", hyperliquid);
  return rows;
}

const percent = (value?: number) => (value === undefined ? "–" : `${(value * 100).toFixed(1)}%`);

const rows = await fetchAll();
// Not every exchange publishes every figure on its board (Bybit has no PnL there, Hyperliquid no drawdown),
// so a filter applies only where the figure exists, and the table shows a dash where it does not.
const passes = (row: Row) =>
  row.roi !== undefined &&
  (row.maxDrawdown === undefined || row.maxDrawdown <= maxDrawdown) &&
  (row.pnl === undefined || row.pnl >= minPnl);
const byRoi = (a: Row, b: Row) => (b.roi ?? 0) - (a.roi ?? 0);
const ranked = [...new Set(rows.map((row) => row.source))]
  .flatMap((source) => rows.filter((row) => row.source === source && passes(row)).sort(byRoi).slice(0, perExchange))
  .sort(byRoi);

const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
console.log(
  `Best ${perExchange} 30-day ROI per exchange, drawdown at most ${percent(maxDrawdown)} and PnL of at least ${money.format(minPnl)}, from ${rows.length} leaders`,
);
console.table(
  ranked.map((row) => ({
    exchange: row.source,
    trader: row.name,
    roi: percent(row.roi),
    pnl: row.pnl === undefined ? "–" : money.format(row.pnl),
    "max drawdown": percent(row.maxDrawdown),
    "win rate": percent(row.winRate),
  })),
);

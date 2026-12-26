// Follows one trader over the Kopyon stream and works out the order that mirrors each change of position.
// It only logs orders until you replace mirror() with calls to your exchange and set DRY_RUN=false.
import { type StreamClientMessage, type StreamServerMessage, streamUrl } from "@kopyon/api";

type EventsMessage = Extract<StreamServerMessage, { type: "events"; topic: "positionEvents" }>;
type PositionEvent = EventsMessage["data"]["events"][number];

type Order = { symbol: string; side: "BUY" | "SELL"; quantity: number; reduceOnly: boolean; reason: string };

function env(name: string, fallback?: string): string {
  const value = process.env[name] || fallback;
  if (value === undefined) throw new Error(`Set ${name}; see .env.example`);
  return value;
}

const apiKey = env("KOPYON_API_KEY");
const subscription = {
  type: "subscribe",
  source: env("SOURCE", "bybit-copy-trading"),
  topic: "positionEvents",
  traderId: env("TRADER_ID"),
  // How often the API reads the trader. Faster than the source refreshes only costs requests.
  intervalSeconds: Number(env("INTERVAL_SECONDS", "5")),
  ...(process.env.MARKET_TYPE ? { marketType: process.env.MARKET_TYPE as "UM" | "CM" } : {}),
} satisfies StreamClientMessage;
const ratio = Number(env("RATIO", "0.1"));
const dryRun = env("DRY_RUN", "true") !== "false";
const baseUrl = process.env.KOPYON_BASE_URL;

// The trader's change turned into your order: opening or adding buys a long and sells a short; cutting or
// closing does the opposite, reduce-only, so the bot never opens a position the trader does not hold.
export function orderFor(event: PositionEvent): Order | null {
  const opens = (side: "LONG" | "SHORT") => (side === "LONG" ? "BUY" : "SELL");
  const closes = (side: "LONG" | "SHORT") => (side === "LONG" ? "SELL" : "BUY");
  switch (event.event) {
    case "opened":
      return { symbol: event.symbol, side: opens(event.side), quantity: (event.size ?? event.position.size ?? 0) * ratio, reduceOnly: false, reason: "opened" };
    case "increased":
      return { symbol: event.symbol, side: opens(event.side), quantity: (event.size - event.previousSize) * ratio, reduceOnly: false, reason: "increased" };
    case "decreased":
      return { symbol: event.symbol, side: closes(event.side), quantity: (event.previousSize - event.size) * ratio, reduceOnly: true, reason: "decreased" };
    case "closed":
      // size is 0 once closed; what was closed is previousSize, or the last position's size.
      return {
        symbol: event.symbol,
        side: closes(event.side),
        quantity: (event.previousSize ?? event.lastPosition.size ?? 0) * ratio,
        reduceOnly: true,
        reason: "closed",
      };
    case "leverageChanged":
      return null;
  }
}

async function mirror(order: Order): Promise<void> {
  const line = `${order.side} ${order.quantity} ${order.symbol}${order.reduceOnly ? " reduce-only" : ""} (trader ${order.reason})`;
  if (dryRun) {
    console.log(`[dry run] ${line}`);
    return;
  }
  // Place the order with your exchange's client here, for example ccxt's createOrder, rounding the quantity
  // to the market's step size. Until then the bot refuses to run live.
  throw new Error(`No exchange connected; cannot place: ${line}`);
}

function handle(message: StreamServerMessage): void {
  switch (message.type) {
    case "subscribed":
      console.log(`Following ${message.traderId} on ${message.source}, read every ${message.intervalSeconds}s`);
      return;
    case "baseline":
      // The positions the trader already holds. Copying them now would enter late, so they are only listed.
      if ("positions" in message.data) {
        console.log(`Trader holds ${message.data.positions.length} positions; mirroring changes from now on`);
      }
      return;
    case "events":
      if (message.topic !== "positionEvents") return;
      if (message.gap) console.warn("Some changes were missed while the source was unreachable; check your positions");
      for (const event of message.data.events) {
        const order = orderFor(event);
        if (order && order.quantity > 0) mirror(order).catch((error) => console.error(error.message));
      }
      return;
    case "hidden":
      console.warn("The trader hides their positions; there is nothing to mirror until they share them again");
      return;
    case "stale":
      console.warn(`Source unreachable: ${message.message}`);
      return;
    case "error":
      console.error(`${message.code}: ${message.message}`);
      if (message.subscription) process.exit(1);
      return;
  }
}

function connect(attempt = 0): void {
  const socket = new WebSocket(streamUrl({ apiKey, ...(baseUrl ? { baseUrl } : {}) }));
  socket.onopen = () => {
    attempt = 0;
    socket.send(JSON.stringify(subscription));
  };
  socket.onmessage = (event) => handle(JSON.parse(String(event.data)) as StreamServerMessage);
  socket.onclose = () => {
    const delay = Math.min(30_000, 1_000 * 2 ** attempt);
    console.warn(`Stream closed; reconnecting in ${delay / 1000}s`);
    setTimeout(() => connect(attempt + 1), delay);
  };
}

console.log(dryRun ? "Dry run: orders are logged, not placed" : "Live: orders go to your exchange");
connect();

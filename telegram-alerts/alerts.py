"""Receives Kopyon webhooks and posts each opened, changed or closed position to Telegram.

Add a webhook in the console (https://console.kopyon.com/streams) for a trader's positionEvents, pointing at
this server, and set the variables in .env.example.
"""

import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import httpx
from kopyon_api.models import EventsPositionEventsMessage
from kopyon_api.types import UNSET
from kopyon_api.webhooks import verify_webhook

SECRET = os.environ["KOPYON_WEBHOOK_SECRET"]
BOT_TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
CHAT_ID = os.environ["TELEGRAM_CHAT_ID"]
TELEGRAM_API = os.environ.get("TELEGRAM_API", "https://api.telegram.org")


def describe(source: str, trader_id: str, event) -> str:
    """One alert line per change: what happened, on which market, and the size now."""
    side = event.side.value
    kind = event.event if isinstance(event.event, str) else event.event.value
    if kind == "opened":
        size = event.size if event.size is not UNSET else event.position.size
        text = f"opened {side} {event.symbol}" + (f": {size}" if size is not UNSET else "") + f" at {event.position.entry_price}"
    elif kind in ("increased", "decreased"):
        text = f"{kind} {side} {event.symbol}: {event.previous_size} → {event.size}"
    elif kind == "closed":
        # size is 0 once closed; what was closed is previous_size, or the last position's size.
        closed = event.previous_size if event.previous_size is not UNSET else event.last_position.size
        text = f"closed {side} {event.symbol} ({closed})"
    else:
        text = f"changed leverage on {side} {event.symbol}: {event.previous_leverage}x → {event.leverage}x"
    return f"{trader_id} on {source} {text}"


def send(text: str) -> None:
    response = httpx.post(f"{TELEGRAM_API}/bot{BOT_TOKEN}/sendMessage", json={"chat_id": CHAT_ID, "text": text})
    response.raise_for_status()


class Webhook(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        if not verify_webhook(SECRET, self.headers.get("X-Kopyon-Signature", ""), raw):
            self.send_response(401)
            self.end_headers()
            return
        # Answer first: Kopyon retries a delivery that does not get a 2xx in time.
        self.send_response(200)
        self.end_headers()

        payload = json.loads(raw)
        if payload.get("type") != "events" or payload.get("topic") != "positionEvents":
            return
        message = EventsPositionEventsMessage.from_dict(payload)
        for event in message.data.events:
            send(describe(message.source.value, message.trader_id, event))


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    print(f"Listening for Kopyon webhooks on :{port}")
    ThreadingHTTPServer(("", port), Webhook).serve_forever()

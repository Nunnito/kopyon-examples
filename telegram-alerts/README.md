# Telegram alerts

A small server that receives Kopyon webhooks, checks their signature with the SDK, and posts each change of a trader's positions to a Telegram chat or channel:

```
W7P1x1K/RzCXaeQyyiXzlg== on bybit-copy-trading opened LONG ETHUSDT: 2.5 at 3105.2
W7P1x1K/RzCXaeQyyiXzlg== on bybit-copy-trading closed SHORT BTCUSDT (0.4)
```

1. Create a bot with [@BotFather](https://t.me/BotFather) and add it to your chat or channel.
2. In the [console](https://console.kopyon.com/streams), add a webhook for the trader's `positionEvents`, pointing at this server's public URL, and copy its signing secret. Webhooks need a paid plan.
3. Run it:

```sh
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in the secret, the bot token and the chat id
set -a && . ./.env && set +a && python alerts.py
```

A request without a valid `X-Kopyon-Signature` gets 401, so only Kopyon can trigger an alert. To also post closed trades with their PnL, add a webhook for `positionHistory` and handle `changes` messages the same way.

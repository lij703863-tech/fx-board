# fx-board · 汇率大盘换算器

A free, no-sign-up currency converter and market board, CNY → HKD by default, with cross rates for 150+ currencies.

免费、无需注册的汇率大盘换算器，默认人民币兑港币，支持全球主要货币交叉换算。

## Features

- Instant conversion with swap, quick amounts and a common-amount reference table
- Market board with search and "popular / all" views, plus a scrolling ticker
- Shows data time, next expected update and connection status
- Auto-refresh every 5 minutes (optional); last rates cached in the browser for offline viewing
- No account, no tracking, no server: a single static page

## Run

Open `index.html` in a browser, or serve the folder with any static server:

```bash
python3 -m http.server 8000
```

## Data

Rates from the free [ExchangeRate-API](https://www.exchangerate-api.com) open endpoint (`open.er-api.com`). Rates are for reference only, not financial advice; bank and exchange-shop prices include spreads and fees.

## License

MIT

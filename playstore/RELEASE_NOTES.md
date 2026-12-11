# Release notes - Quant Desk AI 1.0.12

## What's new (Play Console)

LiqMap is here: a liquidation heatmap across price and time, built from live open interest and long/short positioning, with real Binance and OKX forced-order prints. See the nearest fuel above and below price, 4H to 30D windows, and check where your own position would liquidate. Real coin and venue logos, a brighter nav, and an AI that reads order-book depth and 1h technicals before answering. Data and analytics only - no trading, custody or advice.

## Short (Play Console, < 500 chars)

AI-first crypto desk: live cross-venue prices, movable charts, CVD, funding, liquidations, positioning, macro strategy and ULIS. Ask the assistant and it reads live data before answering. Price alerts live in the header bell. No trading, no custody, no advice.

## Full

- **Coin icons** — real currency marks next to every symbol in the header selector, Desk, Market, Chart, CVD, Markets, Screener, Funding, Liquidations, Alerts, ULIS and Whales. 2066 logos are bundled offline; newer tickers fall back to a colored letter badge.
- **Venue logos** — Binance, Coinbase, Bybit, OKX and other public exchange marks beside venue names in the cross-venue list, CVD venue cards and web cross-venue table.
- **AI limits** — 6 AI requests per minute across chat, support and chart, a 50-message daily support cap, 1200-character prompts and trimmed message history.
- **Brighter navigation** — the bottom nav buttons are now near-white instead of grey for better readability.
- **Desk home** — the app now opens on a compact desk with live price, funding, open interest, CVD control, taker flow, liquidations, long/short positioning and a 1-minute tape.
- **Ask the desk** — quick AI prompt on the home screen with one-tap questions for long/short, flow, funding and liquidations. AI moves to the second tab.
- **Pro data locks** — Free users see blurred long/short and liquidity data on Desk, and buyer/seller control on Market, with a clear AI Pro unlock.
- **Timed Pro offer** — Free users see one Pro plan popup per day after spending time in the app.
- **Customer service** — new support AI at the top of More. It answers common issues first and only asks for contact details when it cannot resolve the issue, then forwards the transcript to the team by email.
- **AI Analyze** — renamed from Analyze. Entry, stop and TP are shown as chart lines and chips, plus the AI read card.
- **Alerts watcher** — price alerts now check every 20 seconds across every app tab while the app is open, not only while the Alerts page is visible. Android notifications still require permission.
- **AI Desk** — ask about flow, funding, liquidations, CVD, macro or the chart. Live data is loaded before every answer. Ask for a long/short call and it gives a clear data-based lean with confidence, entry, invalidation and risk.
- **Deeper AI context** — the assistant now reads cross-venue order-book depth (imbalance, walls, spreads, notional bands) and 1h chart technicals (trend, RSI, ATR, range position) alongside prices, CVD, funding, positioning, liquidations and macro. On the web it also reads the live book, tape, regime, bias matrix and liquidity events.
- **AI memory** — recent conversation is saved on the device and restored on launch. Clear it from the chat header.
- **Onboarding** — four quick screens covering the AI desk, chart tools, risk and plans. Reset it from Settings.
- **Faster pages** — secondary desks are split into lazy-loaded chunks and prefetched in the background.
- **Risk management** — position size, max loss, stop distance, leverage, R:R and estimated liquidation. Open it from More or the Risk button on the chart.
- **Settings** — plan, notifications, clear chat/drawings/cache, reset onboarding, API status and legal links.
- **Chart** — 300 candles, drag to pan, zoom buttons, tap for OHLC, EMA20/50, volume, live-edge button.
- **Chart drawing tools** — horizontal levels, trendlines and support/resistance zones. Saved per symbol and timeframe.
- **AI chart read** — Analyze returns a long/short/wait call, confidence, entry, stop, target, support and resistance, and draws the levels on the chart. Free 2/day, AI Pro 10/day, Desk Pro 30/day.
- **Chart signals** — composite up/down bias, CVD, taker flow, funding, long/short and liquidation chips. Tap a chip for the number behind it.
- **CVD tab** — cumulative volume delta with 1m–4h windows, buy ratio, divergence and Binance / Coinbase / Hyperliquid venue deltas.
- **Market** — redesigned with venue icons, cross-venue prices, spot/perp flow, buyer/seller control and macro snapshot.
- **Locked desks** — AI Pro and Desk Pro pages show a live blurred preview with an in-app subscribe popup.
- **Macro Strategy** — directional bias gauge, weighted signal list and an AI strategy read.
- **ULIS** — unstable-liquidity score, cascade proximity, risk components and a liquidation ladder.
- **Macro & FX** — rates, inflation and dollar series when FRED is configured, plus live USD FX.
- **LiqMap** — a liquidation heatmap across price and time, built from open interest and long/short positioning, with real Binance/OKX forced-order prints, nearest-fuel levels, 4H–30D windows and a position checker.
- **More hub** — Liquidations, LiqMap, Funding & OI, Positioning, RSI Screener, Whales, Markets, Intel, Alerts, Plans, legal and account. Filter desks from the search box.
- **Alerts** — moved to the header bell and More. Local Android notifications while the app is open.
- **Loading screen** — branded animated chart while the WebView boots.
- **Billing** — Google Play subscriptions through RevenueCat (`ai_pro`, `desk_pro`) with Play's regional `.99` pricing ($8.99/month, $84.99/year, $23.99/month, $229.99/year in the US).

## Notes for review

- Data and analytics only. No order execution, custody, wallet or investment advice.
- Subscriptions are sold through Google Play and can be cancelled in Google Play.
- AI answers are generated from live market data. The conversation is saved locally on the device and can be cleared in the chat header.
- AI directional calls are data-based leans, not personalized investment advice.

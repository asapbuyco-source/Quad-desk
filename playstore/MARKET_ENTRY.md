# Market entry plan — Quant Desk AI (Android)

## The wedge

Do **not** launch another mobile CoinGlass. CoinGlass already wins breadth, historical liquidation heatmaps and API depth.

Launch as the **AI co-pilot for perp traders on mobile**:

> “Ask what changed across venues, flow and macro — and get an answer from live data.”

The app is for reading and understanding the market, not executing trades. That keeps it away from broker/custody requirements and makes the AI the product, not a side button.

## Why now

- Crypto derivatives volume was **$35.08T in H1 2026**; perpetuals are roughly **93%** of derivatives activity.
- CoinGlass had around **9.8M monthly visits** in September 2026 and was acquired by CoinMarketCap. Demand is proven; competition is stronger than ever.
- Hyperliquid reached roughly **$15B open interest** and a majority of DEX perp share. Its users are underserved by mobile analytics.
- Most derivatives terminals are desktop-first and data-dense. Mobile users get a squeezed desktop layout, not a mobile workflow.

## Competitor map

| Product | Mobile strength | Weakness we can exploit |
|---|---|---|
| CoinGlass | Deep data, heatmaps, brand | Dense, desktop-first, no conversational AI |
| CoinAnk | Broad free dashboard | Web-first, limited explanation |
| Coinalyze | Lightweight, cheap | Basic UI, no AI, no Hyperliquid depth |
| TradingView | Best charting | No derivatives-specific AI or venue context |
| Binance / Bybit apps | Native trading | Exchange-siloed, not cross-venue research |
| Hyperliquid app | Native trading | No cross-venue macro/flow context |
| AI chat tools | Conversational | No live derivatives data, often generic |

**Our gap:** live cross-venue derivatives data + CVD + macro + an assistant that explains it, in a mobile-first app.

## Pages that earn a place in the app

The app should stay focused. Current tabs:

1. **AI** — the reason to install.
2. **Chart** — candles, EMA20/50, volume, 1m–1d, “Ask AI about this chart”.
3. **Market** — live venues, Coinbase/Hyperliquid premium, CVD, macro trends.
4. **Alerts** — local price alerts with notifications while the app is open.
5. **More** — plan, restore, account, legal, full web terminal.

Next pages, in order:

1. **Watchlist** shared across Chart/Market/Alerts.
2. **Liquidations** — clusters and 24h heat.
3. **Funding & OI screener** — extremes across venues.
4. **Whales** — Hyperliquid top accounts.
5. **Options** — DVOL, max pain, term structure.
6. **Server-side alerts** — the paid hook that makes alerts reliable 24/7.

Do not add every desktop page. Add the five a mobile trader checks during the day.

## Positioning

**Name:** Quant Desk AI  
**Category:** Finance  
**One-liner:** “The AI derivatives desk for your pocket.”

**Promise:** live funding, CVD, liquidations and macro, explained in plain language.

**Not:** a broker, exchange, wallet, signal group or copy-trading app.

## Pricing

| Plan | Price | Role |
|---|---|---|
| Free | $0 | 5 AI questions/day, live market snapshot |
| AI Pro | $9/mo or $86/yr | 100 questions/day, macro/CVD context |
| Desk Pro | $24/mo or $228/yr | Full web terminal + 200 questions/day |

$9 is the impulse tier. $24 sits below CoinGlass Prime at $28. Do not sell Institutional/API in the app until API keys and server-side alerts exist.

## Go-to-market

### 1. Play Store ASO

Target phrases:

- crypto derivatives app
- funding rate app
- liquidation app
- Hyperliquid analytics
- crypto AI assistant
- open interest app
- perp trading app

Use screenshots that show the AI answer, the chart and live venues — not a wall of tables.

### 2. Comparison content

Publish and link:

- Quant Desk AI vs CoinGlass
- Quant Desk AI vs CoinAnk
- Quant Desk AI vs Coinalyze
- Best mobile app for Hyperliquid analytics
- How to read funding and CVD on mobile

The existing `/compare` page is the template.

### 3. Communities

- Hyperliquid traders and ecosystem Telegram/Discord groups.
- Binance/Bybit perp communities.
- Crypto YouTube and X creators who explain funding and liquidations.
- University trading societies and small prop desks.

Offer a founding-member annual deal and a referral code. Track with Play install referrer later.

### 4. Distribution loop

Free AI question → useful answer → screenshot shared → install → alert created → daily habit → paid AI Pro.

The product should ask for the install after a useful web answer: “Continue in the Android app.”

### 5. Trust

- Every number shows source and timestamp.
- Say when data is missing.
- No fake win rates, no signals, no “guaranteed” language.
- Publish methodology and status page.
- Support email must be live before launch.

## Metrics

- Install → first AI question: target 60%.
- First question → second session: target 35%.
- Free → paid: target 2–4%.
- D30 retention: target 20%+.
- AI questions per active user per week: target 5+.
- Alert creation rate: target 25% of active users.
- Churn: under 8%/month.

## 30-day launch plan

**Week 1:** billing products + RevenueCat, test purchases, support email, Play listing, privacy/data safety.
**Week 2:** closed testing with 12 testers, fix crashes, improve first-run AI prompt.
**Week 3:** add watchlist + liquidations page, publish comparison pages, contact 10 creators.
**Week 4:** production rollout, founding-member offer, first market note, measure install → AI → paid.

## Risks

- **Play financial policy:** declare financial features, no trading, no advice, no custody. Keep the disclaimer visible.
- **AI cost:** free tier is 5/day; monitor Groq usage and rotate the key if abused.
- **Alert reliability:** local alerts only run while the app is open. Do not market them as 24/7 until a server-side worker exists.
- **Data licensing:** public exchange endpoints are fine for display; check terms before reselling API data.
- **Competition:** CoinGlass can copy AI features. Move fast on mobile UX, Hyperliquid depth and explainability, not data breadth.

# Final audit — Quant Desk AI 1.0.12 (versionCode 13)

Date: 2026-12-11

## Build

| Item | Value |
|---|---|
| Package | `com.quantdesk.ai` |
| Version | 1.0.12 |
| versionCode | 13 |
| Min SDK | 24 |
| Target SDK | 36 |
| AAB | `playstore/quant-desk-ai-1.0.12-release.aab` (12.13 MiB) |
| Release APK | `playstore/quant-desk-ai-1.0.12-release.apk` (12.35 MiB) |
| Debug APK | `playstore/quant-desk-ai-1.0.12-debug.apk` (16.60 MiB) |
| Upload key | `android/keystore/quantdesk-upload.jks` |
| Certificate SHA-256 | `c0b415b00d6f342612a5dc72bef95bf93a14b161efe76d9e7f0a2f23855e0a96` |
| AAB SHA-256 | `EF110984F1470BAC69F8687DB9431BD05466BE8FA1A27402115B4628A1284D9D` |

> **2026-12-11:** 1.0.12 adds the LiqMap heatmap on web and Android, with a new backend `/liqmap` endpoint. It keeps the `.99` price alignment and the 1.0.11 icon, AI-depth and rate-limit work described below.

The version was bumped to **1.0.12 (13)** because 1.0.11 (12) was the previous build.

Verified:

- `npm run build:mobile` passes.
- `npx cap sync android` passes.
- `gradlew bundleRelease` passes.
- AAB contains the Desk home, 1m tape, AI quick prompt, Pro locks, timed offer, AI chart plan, customer-service AI, drawing tools, chat memory, CVD code and the LiqMap board.
- APK is signed with the expected upload key.
- Permissions: `INTERNET`, `com.android.vending.BILLING`, `POST_NOTIFICATIONS`.
- `/liqmap` smoke-tested locally for BTC, ETH, SOL and HYPE, plus the Bybit fallback.

A copy of the AAB is at:

```text
C:\Users\pc\Downloads\quant-desk-ai-1.0.12-release.aab
```

## What was implemented

### Desk home

- First bottom tab is now **Desk**; AI moves to second.
- Live price, 24h change, funding, total open interest and CVD control.
- AI quick prompt with one-tap questions for long/short, flow, funding and liquidations.
- Compact metric cards for CVD, taker flow, funding, OI, 24h liquidations and retail long/short.
- Recorded 1-minute tape with side, USD delta, price and volume.
- Nearest liquidation cluster with forced-order value and heavier side.
- Quick links to chart and risk check.
- Refreshes every 25 seconds.
- Bottom navigation is now **Desk · AI · Chart · Market · More**; CVD remains available from Desk and More.

### Chart

- 300 candles, drag to pan, zoom in/out, live-edge button.
- Horizontal line, trendline and support/resistance zone tools.
- Undo, clear and per-symbol/timeframe local persistence.
- Composite signal strip: bias, CVD, taker flow, funding, long/short and liquidations.
- Tap a signal chip for the value and contribution.
- **Analyze** button:
  - Calls the AI with live market context.
  - Returns LONG, SHORT or WAIT.
  - Shows confidence, entry, stop, target and support/resistance.
  - Draws support/resistance levels on the chart.
  - Draws a target projection to the right of price.
  - Aligns the action with the composite bias when the two disagree.

### AI chat

- Local conversation memory saved on the device.
- Restores the conversation after restart.
- Clear button in the chat header.
- “Long or short BTC?” starter prompt.
- Answers with a direct LONG/SHORT call, confidence, entry, invalidation, target and risk note.
- `DESK_BIAS` is added to the AI context so the chat and chart use the same composite score.

### Other screens

- CVD tab with 1m–4h windows, buy ratio, divergence and venue deltas.
- Macro Strategy with directional gauge and weighted signals.
- ULIS with instability score, cascade proximity and liquidation ladder.
- Macro & FX with FX fallback when FRED is not configured.
- More hub with desk filter.
- Alerts in the header bell and More.
- Branded animated chart loading screen.

### Market redesign

- Icon-led Live Market header, hero price card with premium chips and spread.
- Spot 5m, Perp 5m and CVD-buy stat cards.
- Cross-venue rows with venue icons, SPOT/PERP tags, prices and premiums.
- Buyer/seller control gauge with venue deltas.
- Macro cards with per-series icons.
- Source and disclaimer footer.

### Monetization and locked desks

Free tier:
- AI assistant (5 questions/day), Chart, Market, CVD, Alerts, Market Intel, Plans and Account.

AI Pro:
- Liquidations, Funding & OI, Positioning, RSI Screener, Markets, Macro & FX and Macro Strategy.

Desk Pro:
- Whales and ULIS, plus everything in AI Pro.

Locked pages:
- Render a live blurred preview of the real page behind a paywall card.
- The card shows the tier, price, feature bullets and a Subscribe button.
- Subscribe opens a bottom-sheet popup with AI Pro and Desk Pro cards.
- “See plans” opens the existing Plans page.
- More hub cards show AI Pro / Desk Pro lock badges.

The gating is client-side for now. Server-side enforcement should be added when entitlements are moved behind the API.

### Onboarding and settings

- Four-screen onboarding: AI desk, chart tools, risk and plans.
- Stored in `qdm.onboarded.v1`; skip or start free.
- Settings page: plan, notification permission, clear chat memory, clear drawings, clear market cache, reset onboarding, API status, version and legal links.

### Risk management

- Full page in More and a Risk popup from the chart.
- Inputs: account, risk %, leverage, entry, stop, target.
- Outputs: max loss, position size, notional, margin, R:R, stop distance, estimated long/short liquidation.
- Risk checks for high risk %, high leverage, tight stops, low R:R and stops beyond liquidation.
- Market context: 1h ATR, funding, long/short, 24h liquidations.
- Uses the AI entry/stop when opened from an AI chart read.

### Analyze rate limits

- Free: 2 AI chart reads/day.
- AI Pro: 10/day.
- Desk Pro: 30/day.
- Counter resets daily and is stored on the device.
- Limit state shows the remaining count, a disabled Analyze button and an Upgrade action.

### Faster page opening

- Secondary desks are lazy-loaded chunks.
- CVD, Plans, Settings and Risk are prefetched after launch.
- Header and bottom navigation stay visible while a page chunk loads.

### Backend

- Railway service in Amsterdam.
- `quantdeskterminal.com/api` proxies to Railway.
- `/health`, `/history`, `/cvd`, `/liquidations`, `/funding-history`, `/oi-leaderboard`, `/live-market`, `/positioning` verified.
- FX fallback to `open.er-api.com`.
- Funding-history guard added.

## Verified in the browser at 360×640

- Desk is the first tab; AI is second; CVD remains reachable from Desk and More.
- Desk loads live price, funding, OI, CVD, taker flow, liquidations, positioning and a 1m tape.
- The Desk AI prompt opens the AI tab with the question seeded.
- Long/short and liquidity cluster are blurred and locked for Free; Market buyer/seller control is blurred and locked.
- The timed Pro offer opened after 60 seconds on a Free account.
- AI Analyze shows ENTRY, STOP and TP as chart lines and chips.
- Customer service AI answered alerts, pricing and escalation questions; the forward form prefilled name, email, phone and issue; the Resend ticket endpoint returned ok and sent the email.
- Alert watcher triggered a live BTC alert while the Desk tab was open, proving it is no longer tied to the Alerts screen.
- Onboarding appears on first launch, advances through four screens and starts the app.
- Settings page shows plan, notification permission, data controls, API status and legal links.
- Risk page calculates position size, max loss, R:R, stop distance and liquidation with live market context.
- Risk popup opens from the chart and carries the AI entry/stop when available.
- Locked AI Pro page shows a blurred live preview and subscribe card; subscribe opens the plan popup.
- Free Analyze limit shows `2/2` reached, disables Analyze and offers Upgrade.
- Paid plan unlocks the page and the Analyze limit updates with the tier.
- Market redesign renders icons, venue rows, buyer/seller control and macro cards.
- Chart drawing: horizontal line, trendline, zone, undo and clear.
- Drawings persisted after reload.
- Analyze returned SHORT 68–78% with S1/S2/R1/R2, entry, stop and target.
- AI chat returned SHORT 65% with entry, invalidation, target and risk.
- Chat history restored after reload.

## Verified on the physical Pixel 6 Pro (1080×2340)

- Installed the signed 1.0.3 release APK over a clean uninstall.
- Onboarding renders, advances through all four screens and starts the free desk.
- AI desk loads live data, shows the 5/5 daily counter, starter prompts and saved-memory note.
- Chart renders 300 candles, signals, drawing toolbar, 2/2 Free AI-read counter and the Risk button.
- Risk popup opens from the chart with account, risk %, leverage, entry/stop/target and R/R.
- Full risk page opens from the popup and loads live ATR, funding, long/short and 24h liquidations.
- More hub shows the new grid icon, Settings and Risk cards, and tier lock badges.
- Settings shows plan, notification permission, local data controls and API status `operational`.
- Subscribe bottom sheet opens from the header plan pill; Plans opens from its CTA.
- Tapping Subscribe reaches RevenueCat and returns the expected `PRODUCT_NOT_FOUND` because Play subscriptions do not exist yet. No crash.
- No `FATAL EXCEPTION` in logcat during the pass.
- The device disconnected midway through the final purchase-error check; that last UI state was verified in Chrome instead.

The Play screenshots in `playstore/screenshots/` were captured from the production mobile build at 1080×1920 (360×640 @3x).

## Findings and risks

### 1. Play policy rejection — blocker

The app is rejected under the Play Console Requirements / financial services rule because a personal account is publishing a crypto-related app and the “Financial features → Other” declaration was set.

Two paths:

- **Path A:** change Financial features to “My app doesn't provide any financial features,” update the listing to data-only wording, and appeal.
- **Path B:** create/verify an organization account and transfer the app.

Full steps and appeal text are in `playstore/POLICY_REJECTION_FIX.md`.

### 2. Support email — blocker

The listing uses `support@quantdeskterminal.com`, but the contact endpoint is not configured. Verify the mailbox or use a working address before resubmitting.

### 3. Billing not live

RevenueCat project, app, entitlements, products, offering and packages are built. Google Play is not connected, and the four Play subscriptions do not exist yet. Until then, purchases remain unavailable.

### 4. Native QA

The earlier 1.0.11 APK/AAB was built and installed on the Pixel 6 Pro (Android 17). Done in 1.0.11: public venue logos (Binance, Coinbase, Bybit, OKX and more) beside venue names in the mobile cross-venue list, CVD venue cards and the web cross-venue table; coin icons in AI suggestions; AI burst limiting (6 requests/minute across chat, support and chart), a 50/day support cap, 1200-char prompt caps and 4000-char per-message trimming. Earlier 1.0.10 verified: 2066 bundled coin logos across the app and a brighter bottom nav. The Play-signed 1.0.4 build had to be uninstalled before the upload-key APK could be installed; this is expected Play App Signing behavior.

- Chart drawing works with touch.
- Keyboard stays below the AI composer.
- Chat history survives an app restart.
- Alert notification permission.
- CVD, Macro, Strategy and ULIS pages.
- Plans page shows the Play billing message.

### 5. AI recommendation risk

The AI now gives explicit LONG/SHORT/WAIT calls with entry, invalidation and target. This is framed as a data-based lean, not personalized advice. It may increase Play’s financial-services scrutiny and creates regulatory risk in some markets. Keep the disclaimers visible and consider legal review before launch.

### 6. Local-only data

- Chat memory is stored in WebView localStorage. Clearing app data clears it.
- Chart drawings are stored in localStorage per symbol/timeframe. No cloud sync.
- No account means no cross-device sync.

### 7. AI consistency

The chart action is overridden to match the composite bias when they disagree. The AI’s written narrative can still mention a different view. Monitor answers and tighten prompts if needed.

### 8. Data-source limits

- FRED macro series require `FRED_API_KEY`.
- Headlines require `MARKETAUX_API_KEY` or `NEWS_API_KEY`.
- Without those keys, the app shows a clear note rather than fake data.

### 9. Drawing tools scope

Implemented: horizontal line, trendline, zone, undo, clear, persistence. Not implemented: Fibonacci, ray, measure tool, text labels, cloud sync.

### 10. Client-side gating

The AI Pro / Desk Pro gate is enforced in the app bundle and local plan state. A determined user could bypass it. Move entitlement checks to the API before relying on this for revenue, especially for the WebSocket/data-heavy endpoints.

## Readiness

| Area | Status |
|---|---|
| Mobile build | Ready |
| Chart + drawings | Ready |
| AI chat memory | Ready |
| AI chart read | Ready |
| Market redesign | Ready |
| Onboarding | Ready |
| Settings | Ready |
| Risk page + popup | Ready |
| Analyze rate limits | Ready (client-side) |
| Faster page opening | Ready (lazy chunks + prefetch) |
| Locked desks + subscribe popup | Ready (client-side) |
| CVD / Macro / Strategy / ULIS | Ready |
| Backend | Live on Railway |
| Play listing copy | Ready |
| Play policy | **Blocked** |
| Support email | **Blocked** |
| Play billing | **Not configured** |
| Physical device QA | **Pending** |

## Next actions

1. Resolve the Play policy rejection (Path A appeal first, then Path B organization transfer if needed).
2. Verify `support@quantdeskterminal.com` or switch to a working support address.
3. Connect Google Play to RevenueCat and create the four subscriptions.
4. Upload `quant-desk-ai-1.0.12-release.aab` to internal testing.
5. Test purchase, restore and cancel with a license-testing account.
6. Reconnect the phone and complete native QA.
7. Run closed testing for 12 testers / 14 days, then production with a staged rollout.

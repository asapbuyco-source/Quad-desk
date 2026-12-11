# Quant Desk AI — Google Play release pack

Step-by-step Play Console fields, declarations and data-safety answers: **`playstore/PLAY_CONSOLE_SETUP.md`**.

## App identity

- **App name:** Quant Desk AI
- **Package:** `com.quantdesk.ai`
- **Version:** 1.0.12 (versionCode 13)
- **Category:** Finance
- **Pricing:** Free to download, optional subscriptions
- **Ads:** None
- **Account required:** No
- **Trading execution:** No. Data and analytics only.

## Store listing copy

**Title (27/30):** Quant Desk AI: Market Desk

**Short description (71/80):**
AI market-data desk for crypto derivatives, with live flow and macro context.

**Full description:**

Quant Desk AI is a market-data and analytics app for crypto derivatives. Ask a question and it reads live cross-venue prices, funding, open interest, CVD, liquidation clusters, positioning and macro trends before answering.

WHAT YOU GET
- Desk AI: ask about the chart, flow, liquidations, funding, macro or any board.
- Live cross-venue prices: Binance spot and perp, Coinbase, Bybit, OKX and Hyperliquid.
- CVD and order flow: Binance, Coinbase and Hyperliquid tape, plus 1m–1d flow windows.
- Macro trends: Fed funds, CPI, 10Y-2Y curve, dollar index and VIX, with 1m/3m direction.
- AI Macro Strategy and ULIS: directional bias, cascade risk and a written read from live data.
- Movable charts with a composite bias strip, funding, positioning and liquidation context.
- Chart drawing tools: trendlines, horizontal levels and zones, saved on the device.
- AI chart read: long/short/wait, confidence, entry, invalidation, support and resistance.
- Local AI memory: your recent conversation is saved on the device.
- Risk management: position size, max loss, stop distance, leverage and estimated liquidation.
- Onboarding and Settings: notifications, local data controls and API status.
- Funding, open interest and liquidation context.
- Price alerts from the header bell, with local Android notifications.
- Every panel prints its source and timestamp. Missing data is reported, not invented.

PLANS
- Free: 5 AI questions per day, AI assistant, chart, market, CVD, alerts and market intel.
- AI Pro: 100 questions per day, liquidations, funding, positioning, RSI screener, markets, macro and strategy.
- Desk Pro: 200 questions per day, whales, ULIS and the full Quant Desk web research terminal.

Subscriptions are sold through Google Play. Cancel anytime in Google Play. Prices are shown in the app before purchase.

IMPORTANT
Quant Desk is a data and analytics product. It does not provide order execution, custody, or investment advice. Crypto derivatives are high risk. Data may be delayed or incomplete. Nothing in the app is investment advice.

Support: support@quantdeskterminal.com
Privacy: https://quantdeskterminal.com/privacy
Terms: https://quantdeskterminal.com/terms

## Graphics

- `playstore/icon-512.png` — 512×512 app icon.
- `playstore/feature-graphic.png` — 1024×500 feature graphic.
- `playstore/screenshots/` — 01-onboarding, 02-desk, 03-ai-assistant, 04-chart, 05-live-market, 06-cvd, 07-risk-management, 08-plans (1080×1920).
- Android launcher icons and splash are generated in `android/app/src/main/res/`.

## Data safety answers

- **Does the app collect or share user data?** Yes, limited.
- **Personal info:** None required. No account, email, phone, contacts or location.
- **App activity / in-app search:** AI questions are sent to our AI provider to generate the answer. Declare as “Other user-generated content” processed for app functionality.
- **Purchase history:** Handled by Google Play and RevenueCat to validate subscriptions. Declare purchase history.
- **Device or other IDs:** RevenueCat may use an anonymous app user ID for subscription state.
- **Data encrypted in transit:** Yes (HTTPS).
- **Data deletion:** AI questions are not stored by the app. Local usage counters can be cleared from Android settings. Subscription data is managed in Google Play.
- **Ads or tracking:** No ads. No cross-app tracking.

## Content rating notes

- Category: Finance / cryptocurrency data.
- Contains financial information and references to crypto derivatives.
- No gambling, no real-money trading, no user-generated public content.
- Recommended audience: 18+.
- Complete the Google Play “Financial features” declaration. State clearly: data and analytics only, no trading, no custody, no advice.

## Subscriptions to create in Play Console

Use two Play subscriptions, each with monthly and annual base plans:

| Play subscription ID | Base plan | Plan | Price |
|---|---|---|---|
| `qd_ai_pro` | `monthly` | AI Pro monthly | $9 / month |
| `qd_ai_pro` | `annual` | AI Pro annual | $86 / year |
| `qd_desk_pro` | `monthly` | Desk Pro monthly | $24 / month |
| `qd_desk_pro` | `annual` | Desk Pro annual | $228 / year |

RevenueCat:
- Entitlement `ai_pro` → AI Pro products.
- Entitlement `desk_pro` → Desk Pro products (includes AI Pro).
- Offering `default` with packages `ai_monthly`, `ai_annual`, `desk_monthly`, `desk_annual`.

The catalog is already created in RevenueCat. The Play side can be pushed with the RevenueCat CLI after Google Play is connected:

```powershell
rc setup google appe840d8ab9f --package com.quantdesk.ai
rc products store plan appe840d8ab9f --file playstore/play-catalog.csv
rc products store apply <plan-id> --yes
```

Build-time variables:

```text
VITE_REVENUECAT_ANDROID_KEY=goog_...
VITE_RC_ENTITLEMENT_AI=ai_pro
VITE_RC_ENTITLEMENT_DESK=desk_pro
VITE_PLAY_AI_MONTHLY_ID=qd_ai_pro:monthly
VITE_PLAY_AI_ANNUAL_ID=qd_ai_pro:annual
VITE_PLAY_DESK_MONTHLY_ID=qd_desk_pro:monthly
VITE_PLAY_DESK_ANNUAL_ID=qd_desk_pro:annual
```

The RevenueCat SDK identifier for a Play subscription is `subscriptionId:basePlanId`. Without these values the app runs on the free tier and shows a billing-not-connected notice. Do not submit the production build until the Play products and RevenueCat key are set.

## Build commands

```powershell
npm run build:mobile
npx cap sync android
cd android
.\gradlew.bat assembleDebug
.\gradlew.bat bundleRelease
```

Artifacts:
- Debug APK: `playstore/quant-desk-ai-1.0.12-debug.apk`
- Release APK: `playstore/quant-desk-ai-1.0.12-release.apk`
- Play Store AAB: `playstore/quant-desk-ai-1.0.12-release.aab`
- Android build outputs: `android/app/build/outputs/apk/` and `android/app/build/outputs/bundle/release/`

Capacitor 8 requires **JDK 21**. Set `JAVA_HOME` before building, for example:

```powershell
$env:JAVA_HOME='C:\Android\jdk21\jdk-21.0.12.1+1'
```

## Signing

- Upload keystore: `android/keystore/quantdesk-upload.jks`
- Credentials: `android/keystore.properties` (gitignored)
- **Back up both files.** Losing the upload key blocks future updates unless Play App Signing reset is approved.
- Enroll in Play App Signing when creating the app.

## Play Console checklist

1. Create the app with package `com.quantdesk.ai`.
2. Upload `app-release.aab` to closed testing.
3. Add store listing, icon, feature graphic and at least 2 phone screenshots.
4. Complete Data safety, content rating and financial features declarations.
5. Add privacy policy URL and support email.
6. Create the four subscription products and connect RevenueCat.
7. Add 12 testers and run closed testing for 14 days if the developer account is a new personal account.
8. Fix any pre-launch report issues.
9. Promote to production.

## Known external blockers

- RevenueCat Android key and Play subscription products are not configured in this build.
- `support@quantdeskterminal.com` must be live before review.
- Privacy policy must remain live and match the Data safety form.
- The app uses a browser-side Groq key, as requested. A determined user can extract it. Rotate it if abuse appears.

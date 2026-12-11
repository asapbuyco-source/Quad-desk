# Play Console setup — Quant Desk AI

This is the exact information to enter when creating the app and publishing it. It is written for the current build:

- Package: **`com.quantdesk.ai`**
- Version: **1.0.12 (versionCode 13)**
- Upload bundle: `playstore/quant-desk-ai-1.0.12-release.aab`
- Upload key: `android/keystore/quantdesk-upload.jks` (credentials in `android/keystore.properties`, both gitignored)

Play Store uses the **AAB** for production. The APK is only for sideloading and local testing.

---

## 1. Before you create the app

Complete these first. Play review will fail without them.

- [ ] Google Play Developer account is identity-verified.
- [ ] Payments profile, tax and bank details are complete.
- [ ] A support email that **actually receives mail**. The listing currently says `support@quantdeskterminal.com`. The contact endpoint is not configured yet, so verify this mailbox works or use a working address until Resend is set up.
- [ ] Privacy policy is live: <https://quantdeskterminal.com/privacy>
- [ ] Data deletion page or section is live. If there is no dedicated page, use the privacy policy URL and add a “Data deletion” section.
- [ ] Back up `android/keystore/quantdesk-upload.jks` and `android/keystore.properties` somewhere safe. Losing the upload key makes updates painful.
- [ ] You are ready to upload the AAB before creating subscriptions.

---

## 2. Create app — exact fields

Play Console → **All apps** → **Create app**.

| Field | Value |
|---|---|
| App name | `Quant Desk AI: Market Desk` |
| Default language | `English (United States)` |
| App or game | **App** |
| Free or paid | **Free** |
| Developer program policies | Accept |
| US export laws | Accept |

The package name is set by the first AAB upload: **`com.quantdesk.ai`**. It cannot be changed later.

Play App Signing is enabled when you upload the first release. Opt in and keep the upload key safe.

After creation:

| Field | Value |
|---|---|
| Category | **Finance** |
| Tags | Crypto, Markets, Trading, Data, Analytics (choose what Play offers) |
| Contact email | A working support email |
| Website | `https://quantdeskterminal.com` |
| Phone | Optional |

---

## 3. Store listing

### App name (30 characters max)

```text
Quant Desk AI: Market Desk
```

### Short description (80 characters max)

```text
AI market-data desk for crypto derivatives, with live flow and macro context.
```

### Full description

```text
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
```

### Graphics

| Asset | File | Requirement |
|---|---|---|
| App icon | `playstore/icon-512.png` | 512×512 PNG |
| Feature graphic | `playstore/feature-graphic.png` | 1024×500 PNG |
| Phone screenshots | `playstore/screenshots/01-onboarding.png` … `08-plans.png` | 8 × 1080×1920 |

Screenshots in order:

1. AI assistant
2. Chart with signal strip
3. Live market
4. CVD
5. More desks
6. Macro Strategy
7. ULIS
8. Plans

Tablet screenshots are optional. If you add them, use the same app at a tablet viewport; do not stretch the phone images.

---

## 4. App access

Choose:

> **All functionality is available without special access.**

There is no login. The free tier shows the core app. Subscriptions only change limits and paid desks.

If Play asks for review instructions, use:

```text
No account is required. The free tier shows the AI chat, chart, market, CVD and all research desks. Subscriptions are optional and can be tested with a license-testing account.
```

---

## 5. Ads

> **No, my app does not contain ads.**

There are no ad SDKs and no cross-app tracking.

---

## 6. Content rating questionnaire

Start the questionnaire. Use these answers:

| Question | Answer |
|---|---|
| Category | **Utility, Productivity, Communication, or Other** |
| Violence | No |
| Blood / gore | No |
| Sexuality / nudity | No |
| Profanity | No |
| Controlled substances | No |
| Gambling / simulated gambling | No |
| User-generated public content | No |
| Users can interact / share content | No |
| Shares location | No |
| Collects personal information | No (the app has no account) |
| Digital purchases | **Yes** (subscriptions) |
| Ads | No |

The generated rating is usually **Everyone** or **Teen**. Set the **target audience to 18+** separately; crypto derivatives content is for adults.

---

## 7. Target audience

> **18 and over only.**

Do not select any child age group. Do not opt into the Families programme.

If asked whether the app is designed for children: **No**.

---

## 8. News app

> **No.**

The app shows market headlines inside Market Intel, but it is a market-data app, not a news publisher.

---

## 9. Government apps

> **No.**

---

## 10. Health

> **No.**

---

## 11. Financial features declaration

Play Console may show **Financial features**. Answer:

- Does the app provide financial products or services? **Yes**
- Type: **Cryptocurrency / financial information and analytics**
- Does the app facilitate trading, custody, transfers or wallets? **No**
- Does the app provide investment advice? **No**

Review note to paste:

```text
Quant Desk AI is a market-data and analytics app for crypto derivatives. It displays public market data (prices, funding, open interest, CVD, liquidations, positioning and macro series). It does not execute orders, hold funds, custody assets, operate a wallet, transfer crypto, or provide investment advice. Subscriptions unlock additional AI questions and research desks.
```

If Play requests a financial-services licence, explain that the app is data-only and does not provide a regulated financial service.

---

## 12. Data safety — exact answers

Open **App content → Data safety**.

### Collection and sharing

| Question | Answer |
|---|---|
| Does your app collect or share any required user data types? | **Yes** |
| Is all collected data encrypted in transit? | **Yes** |
| Do you provide a way for users to request data deletion? | **Yes** |
| Data deletion URL | `https://quantdeskterminal.com/privacy` (or a dedicated deletion page) |

### Data types

| Data type | Collected | Shared | Purpose | Optional? |
|---|---|---|---|---|
| Purchase history | Yes | Yes — RevenueCat / Google Play | App functionality, account management | No (required for subscriptions) |
| Device or other IDs | Yes | Yes — RevenueCat | App functionality, account management | No |
| Other user-generated content (AI prompts) | Yes | Yes — AI provider | App functionality | Yes (only when the user asks the AI) |

Do **not** declare:

- Name, email, phone, address, contacts
- Precise or approximate location
- Photos, videos, audio, files
- Health, fitness, messages, calendar
- Web browsing history
- Installed apps

### Security and handling

- Data is encrypted in transit with HTTPS.
- AI prompts are sent to the AI provider to generate an answer and are not stored by the app.
- Subscription state is validated by Google Play and RevenueCat.
- No ads, no cross-app tracking, no data sold.

### Data deletion

Use this text if Play asks for a deletion explanation:

```text
The app has no account and does not store AI questions. Users can clear local app data from Android settings. Subscription data is managed through Google Play. Data deletion requests can be sent to support@quantdeskterminal.com or through the privacy policy page.
```

---

## 13. Monetization — subscriptions

Create two subscription products, each with a monthly and an annual base plan.

| Play subscription ID | Base plan | Price | Entitlement |
|---|---|---|---|
| `qd_ai_pro` | `monthly` | $9 / month | `ai_pro` |
| `qd_ai_pro` | `annual` | $86 / year | `ai_pro` |
| `qd_desk_pro` | `monthly` | $24 / month | `desk_pro` |
| `qd_desk_pro` | `annual` | $228 / year | `desk_pro` |

Recommended settings:

- Base plan type: **Auto-renewing**
- Grace period: **3 days**
- Account hold: **30 days** (Play default)
- Resubscribe: **Enabled**
- Free trial: **None at launch**
- Prices: set the US price; use Play’s automatic currency conversion for other regions
- Benefits:
  - AI Pro: 100 AI questions/day, macro trends, deeper CVD context
  - Desk Pro: 200 AI questions/day, all desks, full web terminal

The RevenueCat catalog is already built. After Google Play is connected, these can be created with:

```powershell
rc setup google appe840d8ab9f --package com.quantdesk.ai
rc products store plan appe840d8ab9f --file playstore/play-catalog.csv
rc products store apply <plan-id> --yes
```

Manual alternative: Play Console → Monetize with Play → Products → Subscriptions.

---

## 14. Release tracks

### Internal testing (first)

1. Testing → Internal testing → Create new release.
2. Upload `playstore/quant-desk-ai-1.0.12-release.aab`.
3. Add your Google account as a tester.
4. Install from the Play link.
5. Test subscribe, restore, cancel and manage subscription.

### Closed testing

- Add at least **12 testers**.
- Keep the test running for **14 days** if this is a new personal developer account.
- Fix every pre-launch report issue before production.

### Production

- Promote the closed test to production.
- Use a staged rollout: **10% → 50% → 100%**.
- Countries: Norway, EU/EEA, UK, US and other markets you can support. Check local crypto marketing rules.

Release notes are in `playstore/RELEASE_NOTES.md`.

---

## 15. Upload details

| Field | Value |
|---|---|
| Artifact | `playstore/quant-desk-ai-1.0.12-release.aab` |
| versionCode | `12` |
| versionName | `1.0.12` |
| Package | `com.quantdesk.ai` |
| Min SDK | 24 |
| Target SDK | 36 |
| Signing | Upload key `quantdesk-upload.jks` + Play App Signing |

Do **not** upload the APK to a production track. Use the APK only for local sideload testing.

For every later upload, increment `versionCode` in `android/app/build.gradle` and rebuild:

```powershell
npm run build:mobile
npx cap sync android
cd android
$env:JAVA_HOME='C:\Android\jdk21\jdk-21.0.12.1+1'
.\gradlew.bat bundleRelease
```

---

## 16. Review notes for Google

Paste this in the review notes field:

```text
Quant Desk AI is a data and analytics app for crypto derivatives. It does not execute trades, hold funds, custody assets, operate a wallet, or provide investment advice.

No account is required. The free tier shows the AI assistant, chart, market, CVD and all research desks. Subscriptions are optional and only increase AI limits and unlock the full web terminal.

Live data sources: Binance, Coinbase, Bybit, OKX, Hyperliquid, FRED and ECB/FX. Every panel prints its source and timestamp. Missing data is reported rather than invented.

Support: support@quantdeskterminal.com
Privacy: https://quantdeskterminal.com/privacy
```

---

## 17. Common rejection reasons

- Financial features declaration missing or says “trading”.
- Privacy policy missing, broken, or not covering AI processing.
- Data safety says no data, but the app calls an AI provider or RevenueCat.
- Support email bounces.
- Purchase flow broken because Play products or RevenueCat are not connected.
- Target audience includes children.
- App access says login required when there is no login.
- Ads declared “No” but an ad SDK is present.
- Screenshots show a different app or stale UI.
- Crypto content without a clear “not advice / no trading” disclaimer.

---

## 18. Current blockers

- [ ] Play Console app not created yet.
- [ ] Google Play service account / RevenueCat Google connection not done.
- [ ] Play subscriptions not created.
- [ ] Support email / Resend not configured.
- [ ] 12 testers for 14 days (new personal accounts).
- [ ] Final native test on the physical phone.

Once the app exists and Google Play is connected, the remaining Play-side product setup is a single `rc products store plan` + `apply`.

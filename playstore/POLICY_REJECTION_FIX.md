# Play policy rejection — fix plan

## What Google flagged

> Violation of Play Console Requirements — Developer Account
> Some types of apps can only be distributed by organizations. You have selected an app category or declared your app offers certain features that require you to submit your app using an organization account.

This is the **Financial Services / organization-account** rule. New personal developer accounts cannot publish apps that Google classifies as financial products or services, including cryptocurrency wallets and exchanges.

The likely trigger is the **App content → Financial features** declaration. Selecting **Other** and describing crypto analytics can make the automated system treat the app as a financial service, even though it is data-only.

---

## Path A — fastest: correct the declaration and appeal

Use this if the app is genuinely data/analytics only: no trading, no custody, no wallet, no exchange, no transfers, no advice.

### 1. Change the declaration

Play Console → **Policy → App content → Financial features**

Select:

> **My app doesn't provide any financial features**

Save.

Do not select:

- Cryptocurrency wallet
- Cryptocurrency exchange
- Stock trading and portfolio management
- Financial advice
- Other

### 2. Align the listing copy

Google’s automated systems read the listing. Keep it about data and analytics.

Use this revised full description:

```text
Quant Desk AI is a market-data and analytics app for crypto derivatives. Ask a question and it reads live cross-venue prices, funding, open interest, CVD, liquidation clusters, positioning and macro trends before answering.

WHAT YOU GET
- Desk AI: ask about the chart, flow, liquidations, funding, macro or any research board.
- Live cross-venue prices: Binance spot and perp, Coinbase, Bybit, OKX and Hyperliquid.
- CVD and order flow: Binance, Coinbase and Hyperliquid tape, plus 1m–1d flow windows.
- Macro trends: Fed funds, CPI, 10Y-2Y curve, dollar index and VIX, with 1m/3m direction.
- AI Macro Strategy and ULIS: directional bias, cascade risk and a written read from live data.
- Movable charts with a composite bias strip, funding, positioning and liquidation signals.
- Funding, open interest and liquidation context.
- Price alerts from the header bell, with local Android notifications.
- Every panel prints its source and timestamp. Missing data is reported, not invented.

PLANS
- Free: 5 AI questions per day and live market snapshots.
- AI Pro: 100 questions per day, macro trends and deeper CVD context.
- Desk Pro: 200 questions per day and access to the Quant Desk web research terminal.

Subscriptions are sold through Google Play. Cancel anytime in Google Play. Prices are shown in the app before purchase.

IMPORTANT
Quant Desk is a data and analytics product. It does not provide order execution, custody, wallets, transfers, or investment advice. Crypto derivatives are high risk. Data may be delayed or incomplete. Nothing in the app is investment advice.

Support: support@quantdeskterminal.com
Privacy: https://quantdeskterminal.com/privacy
Terms: https://quantdeskterminal.com/terms
```

Also update the short description if needed:

```text
AI market-data desk for crypto derivatives, with live flow and macro context.
```

Avoid these words in the title and short description:

- trading app
- exchange
- wallet
- broker
- invest
- signals
- profit

### 3. Submit an appeal

Play Console → **App status / Publishing overview → Appeal**.

Use this text:

```text
My app, Quant Desk AI: Market Desk (com.quantdesk.ai), is a market-data and analytics app. It does not provide banking, loans, payments, money transfer, stock trading, investment funds, cryptocurrency wallets, cryptocurrency exchanges, custody, or investment advice. It does not execute orders or hold user funds.

The app displays public market data — prices, funding, open interest, CVD, liquidations, positioning and macro series — and generates explanatory AI text. Subscriptions unlock additional AI usage and research pages; they are not financial services.

I have updated App content → Financial features to "My app doesn't provide any financial features" and revised the store listing to describe the app as data and analytics only. Please re-review it under the data/analytics category.
```

### 4. Resubmit

After the appeal, go to **Publishing overview** and send the changes for review.

This path may take up to 7 days.

---

## Path B — compliant if Google insists: organization account

Use this if the appeal is rejected, or if you want the guaranteed path for a crypto-related app.

### Requirements

- A registered legal entity (AS, ENK, Ltd, LLC, etc.).
- Legal name, registered address, website and business contact.
- Organization verification. Google may request a D-U-N-S number and business documents.
- A $25 registration fee if you do not already have an organization account.

### Steps

1. Create a new **organization** developer account in Play Console.
2. Complete organization identity verification.
3. From the personal account, open the app → **Setup → Advanced settings → Transfer app**.
4. Enter the organization account ID and accept the transfer.
5. The package name, installs and reviews move with the app. Recreate subscriptions if they were already created (they have not been created yet, so no loss).

Do not create a new personal account and re-upload the app. That is a policy violation and can lead to termination.

---

## What not to do

- Do not create a second personal account to republish the same app.
- Do not change the package name to bypass the review.
- Do not declare “no financial features” while the listing says “exchange”, “wallet”, “broker” or “trading”.
- Do not leave the “Financial features → Other” declaration in place and appeal without changing it.

---

## Recommended order

1. Change Financial features to **none**.
2. Update the listing to the data/analytics copy above.
3. Appeal with the text above.
4. In parallel, start organization verification if you have a legal entity.
5. If the appeal fails, transfer the app to the organization account.

The app is data-only, so Path A has a reasonable chance. The organization account is the guaranteed long-term fix if Google classifies crypto market data as a financial service.

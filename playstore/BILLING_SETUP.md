# Google Play billing setup — Quant Desk AI

## Status

RevenueCat is now connected and the catalog is built. You do **not** need to create products or entitlements by hand in the RevenueCat dashboard.

| Item | Value |
|---|---|
| RevenueCat project | `Quant Desk AI` (`proj6aa4dea2`) |
| Android app | `com.quantdesk.ai` (`appe840d8ab9f`) |
| Entitlements | `ai_pro`, `desk_pro` |
| Offering | `default` (current) |
| SDK key | stored in `.env` as `VITE_REVENUECAT_ANDROID_KEY` |

Play subscription structure (Play's recommended model — one subscription with two base plans):

| Play subscription ID | Base plan | RevenueCat store ID | Price |
|---|---|---|---|
| `qd_ai_pro` | `monthly` | `qd_ai_pro:monthly` | $9 / month |
| `qd_ai_pro` | `annual` | `qd_ai_pro:annual` | $86 / year |
| `qd_desk_pro` | `monthly` | `qd_desk_pro:monthly` | $24 / month |
| `qd_desk_pro` | `annual` | `qd_desk_pro:annual` | $228 / year |

`desk_pro` includes everything in `ai_pro`.

## What is already in the app

- Google Play Billing through RevenueCat.
- Monthly/annual plan cards, Subscribe, Restore purchases, Manage subscription.
- The app reads `ai_pro` / `desk_pro` at launch and after every purchase.
- If Play products are missing, the app stays on Free and shows a message instead of faking a purchase.

## Remaining steps

### 1. Create the app in Play Console and upload an AAB

Google does not allow creating an app through its API. This part is manual:

1. Play Console → **Create app**.
2. App name **Quant Desk AI**, package **`com.quantdesk.ai`**.
3. Complete the store listing, privacy policy, data safety and content rating.
4. Upload `playstore/quant-desk-ai-1.0.12-release.aab` to **Closed testing** (or Internal testing).
5. Complete the payments profile, tax and bank details.

You cannot create subscriptions in Play until at least one build has been uploaded.

### 2. Connect Google Play to RevenueCat

Run this in a normal PowerShell window (it needs your Google sign-in and 2FA):

```powershell
rc setup google appe840d8ab9f --package com.quantdesk.ai
```

The RevenueCat CLI will:

1. Open Google sign-in locally.
2. Enable the required Google APIs on a Google Cloud project you choose.
3. Create a RevenueCat service account and key.
4. Grant that service account package-scoped access to `com.quantdesk.ai` in Play Console.
5. Upload the credential to RevenueCat.

Requirements: you must be an owner/editor of the Google Cloud project and an owner/admin of the Play developer account.

If no Google Cloud project appears, create one first at <https://console.cloud.google.com> (for example `quant-desk-billing`), then rerun the command.

### 3. Push the subscriptions into Play Console

After step 2 succeeds, run:

```powershell
rc products store sync appe840d8ab9f
```

Review the diff, then apply it. Or generate a plan non-interactively:

```powershell
rc products store plan appe840d8ab9f --file playstore/play-catalog.json --json
rc products store apply <plan-id> --yes
```

`playstore/play-catalog.json` contains the four products and prices. Adjust prices there if needed before applying.

The CLI reports each product as:

- `READY` — sellable.
- `IN_PROGRESS` — Play is still processing.
- `INCOMPLETE` — missing price/metadata; follow the printed next action.
- `FAILED` — could not be applied.

### 4. Build with the billing key

The key is already in `.env`. Rebuild:

```powershell
npm run build:mobile
npx cap sync android
cd android
$env:JAVA_HOME='C:\Android\jdk21\jdk-21.0.12.1+1'
.\gradlew.bat bundleRelease assembleRelease
```

Upload the new AAB from `android/app/build/outputs/bundle/release/`.

### 5. Test purchases

Play Billing only works for builds installed **from Google Play**, not a sideloaded APK.

1. Play Console → **Setup** → **License testing** → add your Google account.
2. Upload the new AAB to **Closed testing**.
3. Join the test link with a licensed test account.
4. Install from Play.
5. Open Plans → Subscribe → complete the test purchase.
6. Confirm the plan changes to AI Pro / Desk Pro.
7. Tap **Restore purchases** and confirm it restores.
8. Cancel in Google Play and confirm the plan returns to Free after the paid period.

### 6. Promote

1. Complete store listing, screenshots, icon and feature graphic.
2. Complete Data safety, content rating and financial features declarations.
3. Fix any pre-launch report issues.
4. Promote closed testing → production.
5. Roll out.

New personal developer accounts currently require **12 testers for 14 days** of closed testing before production.

## What happens after setup

- Google Play processes payment and renewals.
- RevenueCat validates the receipt and updates the entitlement.
- The app reads the entitlement at launch.
- Restore purchases works without a backend.
- Cancellations and billing issues show after RevenueCat refreshes customer info.

## Important

- Never put the Google service-account JSON inside the app. Only the RevenueCat **public SDK key** goes into the mobile build.
- Product IDs and base plan IDs are permanent after creation.
- RevenueCat identifies Play subscriptions as `subscriptionId:basePlanId`; that is why the app uses `qd_ai_pro:monthly`, not `qd_ai_monthly`.
- Do not submit a build with broken purchase buttons. Connect Play and apply the catalog first.

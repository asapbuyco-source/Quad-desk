# Google Play billing setup — Quant Desk AI

## Short answer

**It is not automatic yet.** The app has the billing code, but you must create the Play subscription products and connect RevenueCat once. After that, purchases, restores, renewals and cancellations are handled automatically by Google Play + RevenueCat.

## What is already in the app

- Google Play Billing through RevenueCat.
- Monthly/annual plan cards.
- `Subscribe` buttons.
- `Restore purchases`.
- `Manage subscription in Google Play`.
- Entitlements: `ai_pro` and `desk_pro`.
- The app reads the entitlement at launch and after every purchase.
- If billing is not configured, the app stays on the free tier and shows a message instead of faking a purchase.

## Before you start

1. Google Play Developer account ($25 one-time).
2. App created in Play Console with package **`com.quantdesk.ai`**.
3. The signed AAB uploaded to **Closed testing** at least once.
4. Payments profile, tax and bank details completed in Play Console.
5. Privacy policy live: `https://quantdeskterminal.com/privacy`.
6. Support email live: `support@quantdeskterminal.com`.

## Step 1 — Create the subscriptions in Play Console

Play Console → your app → **Monetize with Play** → **Products** → **Subscriptions**.

Create four subscriptions:

| Product ID | Base plan | Price |
|---|---|---|
| `qd_ai_monthly` | monthly | $9 / month |
| `qd_ai_annual` | annual | $86 / year |
| `qd_desk_monthly` | monthly | $24 / month |
| `qd_desk_annual` | annual | $228 / year |

For each one:

1. Create the subscription.
2. Add a base plan (monthly or annual).
3. Set the price for Norway and the countries you sell in.
4. Set the base plan to **Active**.
5. Save and activate the subscription.

Product IDs are permanent. Do not change them after release.

## Step 2 — Create the RevenueCat project

1. Sign up at RevenueCat.
2. Create a project.
3. Add an **Android** app with package `com.quantdesk.ai`.
4. In Google Cloud, create a service account with Play Developer API access:
   - Enable **Google Play Android Developer API**.
   - Grant the service account access to the Play app.
   - Give it financial/purchase permissions.
   - Download the JSON key.
5. Upload that JSON to RevenueCat when it asks for Play credentials.
6. Import the four products from Play.
7. Create entitlements:
   - `ai_pro` → `qd_ai_monthly`, `qd_ai_annual`
   - `desk_pro` → `qd_desk_monthly`, `qd_desk_annual`
8. Create one offering called `default`.
9. Add packages to the offering with identifiers exactly:
   - `qd_ai_monthly`
   - `qd_ai_annual`
   - `qd_desk_monthly`
   - `qd_desk_annual`
10. Copy the **Android SDK key** (`goog_...`).

## Step 3 — Build with the billing key

Add these to `.env` or pass them as Vercel/mobile build variables:

```text
VITE_REVENUECAT_ANDROID_KEY=goog_...
VITE_RC_ENTITLEMENT_AI=ai_pro
VITE_RC_ENTITLEMENT_DESK=desk_pro
VITE_PLAY_AI_MONTHLY_ID=qd_ai_monthly
VITE_PLAY_AI_ANNUAL_ID=qd_ai_annual
VITE_PLAY_DESK_MONTHLY_ID=qd_desk_monthly
VITE_PLAY_DESK_ANNUAL_ID=qd_desk_annual
```

Then rebuild:

```powershell
npm run build:mobile
npx cap sync android
cd android
$env:JAVA_HOME='C:\Android\jdk21\jdk-21.0.12.1+1'
.\gradlew.bat bundleRelease
```

Upload:

```text
playstore/quant-desk-ai-1.0.0-release.aab
```

or the newly rebuilt AAB in `android/app/build/outputs/bundle/release/`.

## Step 4 — Test purchases

Play Billing only works for builds installed from Google Play, not a sideloaded APK.

1. Play Console → **Setup** → **License testing**.
2. Add your Google account and any test accounts.
3. Upload the AAB to **Closed testing**.
4. Join the test link with a test account.
5. Install from Play.
6. Open Plans → Subscribe → complete the test purchase.
7. Confirm the plan changes to AI Pro / Desk Pro.
8. Tap **Restore purchases** and confirm it restores.
9. Cancel in Google Play and confirm the plan returns to Free after the paid period.

## Step 5 — Promote

1. Complete store listing, screenshots, icon, feature graphic.
2. Complete Data safety, content rating and financial features declarations.
3. Fix the pre-launch report.
4. Promote closed testing → production.
5. Roll out.

If the developer account is a new personal account, Google currently requires **12 testers for 14 days** of closed testing before production.

## What happens after setup

- Google Play processes payment and renewals.
- RevenueCat validates the receipt and updates the entitlement.
- The app reads the entitlement at launch.
- Restore purchases works without a backend.
- Cancellations and billing issues are reflected after RevenueCat refreshes customer info.

## Important

- Never put the Google service-account JSON inside the app. Only the RevenueCat **public SDK key** goes into the mobile build.
- The current release AAB has **no billing key**, so it runs on the free tier. Rebuild after adding the key.
- Do not submit a build with broken purchase buttons. Add the key and products first.

# Cross-platform subscriptions — RevenueCat + Firebase

The website and Android app now share one subscription identity: the **Firebase UID**.

## Flow

```text
Android app                    Website
Firebase sign-in               Firebase sign-in
      │                              │
      └──────── same Firebase UID ───┘
                     │
              RevenueCat customer
             /                    \
Google Play subscription     Web Billing subscription
             \                    /
              RevenueCat entitlements
                     │
          GET /api/entitlements
```

- Mobile configures RevenueCat with `appUserID: null`, then calls `Purchases.logIn({ appUserID: firebaseUid })` after sign-in.
- Web configures `@revenuecat/purchases-js` with the same Firebase UID.
- A Play purchase made before sign-in is aliased to the account when the user signs in. `Restore purchases` remains available.
- The backend endpoint `GET /api/entitlements` verifies the Firebase ID token and reads RevenueCat with the secret key.

## Backend variables

Set on Railway:

```text
REVENUECAT_SECRET_KEY=sk_...
```

The endpoint is:

```text
GET /api/entitlements
Authorization: Bearer <Firebase ID token>
```

Response:

```json
{
  "active": true,
  "tier": "desk",
  "webPlan": "pro",
  "ai": true,
  "desk": true,
  "source": "revenuecat",
  "expiresAt": "2027-01-04T12:00:00Z",
  "entitlements": ["desk_pro"]
}
```

Results are cached for 60 seconds per Firebase UID.

## Web variables

Create a **Web Billing app** in RevenueCat first, connect Stripe/Paddle/RevenueCat Billing, then set:

```text
VITE_REVENUECAT_WEB_API_KEY=rcb_...
VITE_RC_WEB_STARTER_MONTHLY=starter_monthly
VITE_RC_WEB_STARTER_ANNUAL=starter_annual
VITE_RC_WEB_PRO_MONTHLY=pro_monthly
VITE_RC_WEB_PRO_ANNUAL=pro_annual
```

The identifiers must match the product IDs in the RevenueCat Web Billing catalogue. If the web key is absent, the website falls back to the existing Lemon Squeezy checkout links, so current sales are not broken.

## Plan mapping

| RevenueCat entitlement | Mobile plan | Website plan |
|---|---|---|
| none | Free | Free |
| `ai_pro` | AI Pro | Starter |
| `desk_pro` | Desk Pro | Pro |
| manual admin flag | — | Institutional |

If you want identical names on both platforms, rename the website tiers to **Free / AI Pro / Desk Pro** later. The mapping keeps price parity today: AI Pro $9 ≈ Starter $9, Desk Pro $24 ≈ Pro $24.

## RevenueCat dashboard setup

1. Keep the existing Android app and entitlements `ai_pro`, `desk_pro`.
2. Create a Web Billing app in the same RevenueCat project.
3. Connect the billing provider and finish the web billing configuration.
4. Create web products and attach them to the same `ai_pro` / `desk_pro` entitlements.
5. Put those product identifiers into the `VITE_RC_WEB_*` variables.
6. Add the production domain to the allowed web origins.

## Deploy

1. Add `REVENUECAT_SECRET_KEY` to Railway and redeploy the backend.
2. Add the web variables to Vercel.
3. Redeploy the website and rebuild the Android app.
4. Sign in with the same email on web and Android.

## Test

1. Create a Firebase account on Android.
2. Buy a Play subscription with a license-testing account.
3. Sign into the website with the same email.
4. Confirm the plan chip shows Starter/Pro and the matching desks unlock.
5. Buy a web subscription with a different account and sign into Android with the same email.
6. Confirm RevenueCat reports the entitlement after `logIn`.
7. Sign out and confirm the account-scoped plan is removed, while Play billing remains manageable in Google Play.

## Notes

- Never grant plan state from localStorage alone. The normalized plan comes from RevenueCat or a validated licence.
- A Play subscription is still managed in Google Play. A web subscription is managed in the web billing portal.
- Do not link Android users to an external web checkout outside Google Play's allowed programmes. Cross-platform access for existing subscribers is fine.
- Institutional plans are still handled manually; the Web Billing CTA routes to Contact us.

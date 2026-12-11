# Railway deployment — Quant Desk backend

The live API now runs on Railway in **Amsterdam (`ams`)**. The site and Android app keep calling `https://quantdeskterminal.com/api`; Vercel rewrites that to the Railway service.

## Resources

| Item | Value |
|---|---|
| Workspace | Elder Tomato's Projects (`3b424b2a-2df0-4069-92d3-17ba962b3e75`) |
| Project | `quad-desk` (`9a9e8648-0120-4f66-a624-bc6295c8d88e`) |
| Environment | `production` (`d297bb84-cb5c-4c8e-9df1-4085590056f2`) |
| Service | `backend` (`54941c02-3c61-4c47-9e8c-abb9e1ea2eb4`) |
| Public domain | `backend-production-85dc0712.up.railway.app` |
| Health | `GET /health` |
| Dockerfile | `Dockerfile.backend` |
| Region | `ams` (EU West) |

The EU region is deliberate: Binance Futures (`fapi.binance.com`) blocks US egress, which broke funding history and the OI leaderboard when the service ran in `iad`.

## Deploy

Create a project token in Railway → project → Settings → Tokens, then:

```powershell
$env:RAILWAY_TOKEN = 'rlwy_proj_...'
railway up --service backend --detach
```

Do not set `RAILWAY_API_TOKEN` at the same time.

The build takes about 90 seconds. Watch the deployment in the Railway dashboard or with:

```powershell
railway logs --service backend
```

## Environment variables

Set on the `backend` service:

```text
BACKEND_API_KEY          random 64-char hex, required at startup
ADMIN_API_KEY            same value as BACKEND_API_KEY
PORT                     8080
FRONTEND_URL             https://quantdeskterminal.com
ADMIN_EMAILS             asapbuyco@gmail.com
RAILWAY_DOCKERFILE_PATH  Dockerfile.backend
BINANCE_API_KEY          from .env
BINANCE_API_SECRET       from .env
TELEGRAM_BOT_TOKEN       from .env
TELEGRAM_CHAT_ID         from .env
```

Optional keys that unlock extra features:

```text
FRED_API_KEY             macro series
MARKETAUX_API_KEY        headlines and sentiment
NEWS_API_KEY             news fallback
WHALE_ALERT_API_KEY      whale alerts
REVENUECAT_SECRET_KEY    Play + web subscription entitlements
RESEND_API_KEY           contact, support and newsletter email
RESEND_AUDIENCE_ID       newsletter audience
CONTACT_TO               support inbox for contact messages
SUPPORT_TO               support inbox for in-app support tickets
CONTACT_FROM             verified Resend sender
NEWSLETTER_FROM          verified Resend sender
```

Without `FRED_API_KEY` the macro endpoint returns `FRED_API_KEY not configured`; without `MARKETAUX_API_KEY` headlines are empty. These are data-source limits, not outages.

## BookMap history

The Depth page's order-book collector records 8 spot venues every 5 minutes into `data/bookmap.sqlite` (override with `BOOKMAP_DB`). Railway's default filesystem is ephemeral, so attach a volume at `/app/data` — or point `BOOKMAP_DB` at a mounted path — if you want the heatmap history to survive deploys. Without a volume, history restarts with the container.

## Vercel proxy

`vercel.json` rewrites:

```json
{
  "source": "/api/:path*",
  "destination": "https://backend-production-85dc0712.up.railway.app/:path*"
}
```

Deploy the frontend after changing it:

```powershell
vercel deploy --prod --yes --archive=tgz
```

Verify:

```powershell
curl https://quantdeskterminal.com/api/health
curl https://quantdeskterminal.com/api/funding-history?symbol=BTCUSDT&limit=5
```

Railway responses include `X-Railway-Edge`; Render responses did not.

## CORS

`backend/main.py` allows:

- `https://quantdeskterminal.com`
- `https://www.quantdeskterminal.com`
- `https://quad-desk.vercel.app`
- `https://localhost` and `capacitor://localhost` (Android WebView)
- local Vite ports

If you add a new domain, add it to `ALLOWED_ORIGINS` and redeploy.

## Rollback

Railway dashboard → project `quad-desk` → service `backend` → Deployments → choose a previous successful deployment → **Redeploy**.

The previous Render backend is still available at `https://quant-desk-backend-dcdo.onrender.com` until you remove it. Revert the `vercel.json` destination if you need to switch back.

## Notes

- The Railway trial service has 1 GB RAM and 2 vCPU. It is enough for the API and liquidation seeder, but watch memory if you add more background collectors.
- The backend keeps caches and liquidation buffers in memory. A redeploy clears them; the OKX liquidation seeder rehydrates on startup.
- Do not put the Railway project token or service-account keys in the repository.

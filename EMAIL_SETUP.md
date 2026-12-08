# Email setup — Resend

Quant Desk sends two kinds of mail through Resend:

| Flow | Endpoint | Recipient | Requires |
|---|---|---|---|
| Contact form | `POST /api/contact` | `CONTACT_TO` | `RESEND_API_KEY` |
| In-app support ticket | `POST /api/support/ticket` | `SUPPORT_TO` or `CONTACT_TO` | `RESEND_API_KEY` |
| Newsletter signup | `POST /api/newsletter` | subscriber | `RESEND_API_KEY` + `RESEND_AUDIENCE_ID` |
| Admin test / broadcast | `POST /api/admin/newsletter/test`, `/broadcast` | admin / audience | same as newsletter |
| Status check | `GET /api/email/status` | public | none |

The browser never sees the Resend key. The backend calls `https://api.resend.com/emails` directly.

## 1. Verify the sending domain in Resend

1. Open [Resend → Domains](https://resend.com/domains) and add `quantdeskterminal.com`.
2. Resend shows the exact DNS records. Add them at Namecheap (`ns1fkl.name.com` is the current nameserver):
   - **MX** for replies (usually `send` or `inbound` subdomain).
   - **TXT SPF** for the sending subdomain.
   - **TXT DKIM** for `resend._domainkey`.
   - Optional **DMARC** TXT on `_dmarc`.
3. Wait for Resend to show **Verified**. This can take a few minutes to a few hours.
4. Do not use `support@quantdeskterminal.com` as `CONTACT_FROM` until the domain is verified. Resend rejects unverified senders.

As of 2026-12-04, public DNS for `quantdeskterminal.com` showed no MX and no TXT records, so domain verification and inbound support mail are **not configured yet**.

## 2. Create the Resend audience

1. Resend → Audiences → create `Quant Desk notes`.
2. Copy the audience ID (`RESEND_AUDIENCE_ID`).
3. Resend → API Keys → create a sending key with access to that audience.

## 3. Set Railway variables

Set these on the `backend` service, then redeploy:

```text
RESEND_API_KEY=re_...
RESEND_AUDIENCE_ID=...
CONTACT_TO=support@quantdeskterminal.com
SUPPORT_TO=support@quantdeskterminal.com
CONTACT_FROM=Quant Desk <support@quantdeskterminal.com>
NEWSLETTER_FROM=Quant Desk <support@quantdeskterminal.com>
```

`CONTACT_FROM` and `NEWSLETTER_FROM` must use the verified domain. `CONTACT_TO` can be any inbox that receives mail; if `support@quantdeskterminal.com` has no mailbox yet, point it at a working inbox until Microsoft 365 / Google Workspace / forwarding is live.

## 4. Redeploy and verify

```powershell
# Status: configured should become true
Invoke-RestMethod https://quantdeskterminal.com/api/email/status

# Contact test (this sends one real email to CONTACT_TO)
$body = @{
  name = "Quant Desk setup test"
  email = "you@example.com"
  topic = "support"
  message = "Resend contact test after domain verification."
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri https://quantdeskterminal.com/api/contact `
  -ContentType "application/json" -Body $body
```

Then submit the dashboard **Contact us** page and the public `/contact` page, and confirm both arrive with a working `Reply-To`.

## 5. Newsletter test

```powershell
$body = @{ email = "you@example.com"; name = "Test"; consent = $true; source = "setup" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri https://quantdeskterminal.com/api/newsletter `
  -ContentType "application/json" -Body $body
```

Check:

- the contact appears in the Resend audience,
- the welcome email arrives,
- `GET /api/email/status` reports `"newsletter": true`,
- the admin Newsletter page loads recipient count and can send a test.

## 6. Safety controls already in place

- Contact form: 5 messages per IP per hour, honeypot field, 10–4000 character message limit, email validation.
- Newsletter: 8 signups per IP per hour, explicit consent required, duplicate contacts tolerated.
- Admin broadcast/test endpoints require Firebase admin identity.
- No message bodies are stored in the database; contact mail is forwarded and discarded.

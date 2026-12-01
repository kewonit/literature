# Deploying Literature at literature.edbn.me

Literature runs as two processes on one machine: the Next.js web server and the
job worker (`pnpm start` starts both). Cloudflare sits in front of it. The
`edbn.me` zone is already on Cloudflare DNS, and a Cloudflare Tunnel carries
HTTPS traffic for `literature.edbn.me` to the web server without opening any
inbound port on the machine.

## 1. Build

```sh
pnpm install --frozen-lockfile
pnpm build
```

## 2. Configure `.env`

| Variable | Value |
|---|---|
| `APP_URL` | `https://literature.edbn.me` (share links and the checkout return address) |
| `SESSION_SECRET` | 32+ random characters |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the team's administrator login |
| `STARTER_CREDITS` | credits for a new account (default 10) |
| `OPENROUTER_API_KEY` or `DEEPSEEK_API_KEY` | model access |
| `BOOK_MAX_USD` | spending cap per 100 pages |
| `POLAR_SERVER` | `production` |
| `POLAR_ACCESS_TOKEN` | organisation access token from Polar |
| `POLAR_WEBHOOK_SECRET` | secret of the webhook endpoint below |
| `POLAR_PACKS` | `product_id:credits:label`, comma-separated |

## 3. Start the app

```sh
NODE_ENV=production pnpm start      # web on :3000 and the job worker
```

Keep it running with the process manager of the host (systemd, pm2 or launchd).
The first start applies all database migrations, including the one that adds
accounts. Back up `data/literature.db` before the first start of a new version.

## 4. Create the tunnel (once)

```sh
cloudflared tunnel login                                  # opens the browser; pick the edbn.me zone
cloudflared tunnel create literature                      # prints the tunnel id and writes its credentials
cloudflared tunnel route dns literature literature.edbn.me
cp deploy/cloudflared.example.yml ~/.cloudflared/config.yml   # then put the tunnel id in it
cloudflared tunnel run literature                         # or: sudo cloudflared service install
```

## 5. Cloudflare settings

- SSL/TLS mode **Full**, and **Always Use HTTPS** on.
- Optionally, a rate-limiting rule on `POST` requests to `/login` and `/signup`
  (for example 10 requests per minute per IP). The app already limits log-in
  to 10 attempts per address and per account every 15 minutes, and sign-up to
  5 per address every hour, using the `cf-connecting-ip` header that the
  tunnel passes through.

## 6. Polar

In the Polar dashboard (production), create one one-time product per credit
pack, then add a webhook endpoint:

- URL: `https://literature.edbn.me/api/webhooks/polar`
- Event: `order.paid`
- Copy its secret into `POLAR_WEBHOOK_SECRET`.

The endpoint must not redirect (Polar does not follow redirects), so keep the
exact host name above.

## 7. Check

- `https://literature.edbn.me/` loads over HTTPS and `/login` shows the form.
- Sign up, start a short book and watch it finish.
- Buy the smallest pack with a real card, then check that the Credits page shows
  "Payment received" and the ledger has one purchase row.

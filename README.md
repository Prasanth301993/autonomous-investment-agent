# Autonomous Investment Agent

A private Next.js + TypeScript investment research dashboard with Binance discovery, SEC issuer-directory lookup, OpenAI-assisted research, Neon/PostgreSQL persistence, authentication, paper trading and scheduled scans.

## Important scope and safety

**This ZIP is a research + paper-trading MVP. It does not place real orders.** Live broker execution is deliberately disabled: no broker is connected, no exchange API key is requested, and `LIVE_TRADING_ENABLED` is false. Do not remove this safeguard by changing an environment variable. A real-money release needs a separately reviewed broker-specific adapter, account eligibility checks, cash-only account verification, withdrawal-disabled API credentials, reconciliation, testing and explicit activation.

Cash-only design requirements:
- No borrowing, loans, credit, margin, leverage, shorting, futures or derivatives.
- Use only cash already held in the trading account.
- No bank linking and no automatic deposits.
- No API withdrawal permission.
- Reinvest only realised net profits after fees.
- A hard-coded order validator rejects buys above available paper cash and sells above long holdings.

The sample paper ledger starts at AED 75 for demonstration. Binance crypto prices are converted to AED using the configured live USD/AED exchange-rate API.

## Stack

- Next.js 15 / React 19 / TypeScript
- Prisma 6 / Neon PostgreSQL
- OpenAI Responses API for research text
- Binance public 24-hour ticker endpoint
- SEC EDGAR company ticker directory
- Vercel Cron
- Optional SMTP email notifications for scheduled scans
- AED paper ledger with live USD/AED exchange-rate data
- Optional Binance Spot paper/live trading controlled by `TRADING_MODE`

## Binance trading modes

- `TRADING_MODE="paper"` and `LIVE_TRADING_ENABLED="false"` use the simulated AED ledger.
- `TRADING_MODE="live"` and `LIVE_TRADING_ENABLED="true"` enable Binance Spot orders.
- `BINANCE_TRADING_ENV="testnet"` uses Binance testnet; `BINANCE_TRADING_ENV="production"` uses Binance production.
- Production additionally requires `LIVE_TRADING_PRODUCTION_CONFIRMATION="I_UNDERSTAND_REAL_TRADES"`.
- Live orders use `LIVE_TRADING_MAX_NOTIONAL_USDT` as a pre-execution USDT order cap.
- Keep Binance API permissions limited to Spot trading and do not enable withdrawal permissions.

## Mobile-first setup with GitHub Codespaces

1. Create a **private** repository on GitHub.
2. Upload/extract this ZIP into the repository. GitHub's web UI can upload files; for a ZIP, extract it first or use Codespaces terminal.
3. Open the repository, choose **Code → Codespaces → Create codespace**.
4. In the Codespaces terminal run:

   ```bash
   npm install
   cp .env.example .env
   ```

5. Create a Neon PostgreSQL project. Copy its pooled or direct connection string into `DATABASE_URL` and retain `sslmode=require`.
6. Generate two random secrets (at least 32 characters) for `AUTH_SECRET` and `CRON_SECRET`. Set a unique email and a strong initial admin password (16+ characters).
7. Add your OpenAI API key to `OPENAI_API_KEY` if you want AI research. Optionally set `OPENAI_API_URL` to use an OpenAI-compatible API, and set `OPENAI_MODEL` to choose the model. Binance market discovery uses the public `/api/v3/ticker/24hr` endpoint by default. `BINANCE_API_KEY` is optional and `BINANCE_API_SECRET` is not used by this paper-trading build.
   Crypto prices are displayed in AED using `USD_AED_API_URL`; paper cash starts at `PAPER_INITIAL_CAPITAL_AED`.
8. To receive the daily cron result by email, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `NOTIFICATION_EMAIL_TO`. The notification email is skipped if the SMTP configuration is incomplete.
9. Run:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

10. Open the forwarded port 3000. Sign in by choosing **Create first admin** once. It must match the environment values.
11. Run a market scan, request research and test simulated buys/sells.

## Vercel deployment

1. Import the private GitHub repository into Vercel.
2. Add all required environment variables from `.env.example` in Vercel Project Settings → Environment Variables.
3. Set `DATABASE_URL`, `AUTH_SECRET`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, `CRON_SECRET`.
4. Optional: set `OPENAI_API_KEY`, `OPENAI_API_URL`, `OPENAI_MODEL`, `BINANCE_API_BASE_URL`, `BINANCE_WEBSOCKET_URL`. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `NOTIFICATION_EMAIL_TO` for cron email notifications. Do not configure Binance trading credentials unless live execution is separately reviewed and implemented.
5. Deploy. Ensure the Neon database is reachable and run migrations as part of the deployment workflow (`npx prisma migrate deploy`).
6. Vercel Cron invokes `/api/cron/daily` with `Authorization: Bearer <CRON_SECRET>` only if the project is configured to send the expected header. If your Vercel Cron setup does not attach this header, use a protected external scheduler or add a verified Vercel cron authentication mechanism; do not make the route public.

## API routes

- `POST /api/auth/bootstrap` — one-time initial admin setup
- `POST /api/auth/login` — sign in
- `POST /api/auth/logout` — sign out
- `GET /api/scan` — authenticated Binance + SEC directory scan
- `POST /api/research` — authenticated AI-assisted report
- `GET /api/portfolio` — authenticated paper ledger
- `POST /api/portfolio` — paper buy/sell with cash/position validation
- `GET /api/reports` — authenticated research reports
- `GET /api/cron/daily` — protected scheduled scan; no trades

## Known MVP limitations

- Paper cash is an AED 75 demo ledger; existing trades created before the AED change may need a currency conversion or migration.
- Portfolio mark-to-market/unrealised P&L and weighted average cost across multiple assets need a dedicated valuation feed and robust ledger.
- Research scoring is a screening heuristic; it is not a prediction or buy signal.
- SEC directory endpoint provides issuer/ticker reference data, not real-time prices or comprehensive fundamentals.
- No live stocks/crypto order execution, no automated strategy, no Telegram sender, and no persistent always-on worker are included yet.
- The sample risk validator includes a 20% order cap against the initial demo value. Review and configure it before any future live deployment.
- Add production-grade rate limiting (e.g. managed edge/WAF), monitoring, dependency scanning, backup testing and independent security review before public deployment.

## Security checklist

- Keep repository private.
- Never commit `.env` or API keys.
- Use unique high-entropy secrets.
- Keep database and OpenAI calls server-side.
- Use least-privilege DB credentials.
- Enable GitHub secret scanning and Dependabot.
- Restrict deployment access and enable MFA on GitHub, Vercel, Neon and exchange accounts.
- Do not paste broker secrets into chat or browser code.
- Any future exchange key must have withdrawals disabled and be restricted to spot trading; enable IP allowlisting where supported.
- Never enable margin, futures, lending, borrowing or withdrawal permissions.
- Paper-test any future execution adapter and reconcile exchange balances before live activation.

## License

Private personal project. No investment advice or return guarantees.

# Loan Manager

A pure HTML, CSS, and JavaScript loan management website with Supabase.
It does not use React, Vite, TypeScript, or a UI framework.

## Run locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

The local server reads the public Supabase values from `.env` and serves
`/config.js`. The `.env` file is ignored by Git.

## Files

- `index.html` — page structure and scripts.
- `styles.css` — all layout, theme, form, table, and responsive styles.
- `app.js` — authentication, pages, Supabase calls, validation, and UI logic.
- `server.mjs` — simple Node static server with no third-party packages.
- `scripts/setup-supabase.mjs` — Supabase database and Auth setup.
- `supabase-upgrade.sql` — database upgrade SQL.
- `.env.example` — environment variable names.
- `vercel.json` — route rewrite for static deployment.

## Features

- Email/password sign-up and sign-in.
- Six-digit email OTP verification and resend countdown.
- Session restore and sign-out.
- Dashboard summaries.
- Loan add, edit, view, delete, filter, search, sort, pagination, and CSV export.
- EMI calculation.
- Payment recording, history, and balances.
- Dark mode.
- Custom confirmation modal and toast messages.

## Supabase setup

Create `.env.local` with:

```text
SUPABASE_ACCESS_TOKEN=your-personal-access-token
SUPABASE_PROJECT_REF=your-project-ref
SITE_URL=http://localhost:5173
REDIRECT_URLS=http://localhost:5173
```

Then run:

```bash
npm run setup:supabase
```

The setup script writes the public URL and anon key to `.env`.

The free built-in Supabase email service has a low hourly limit. If OTP emails
stop arriving, configure custom SMTP (for example, Gmail SMTP) in Supabase.

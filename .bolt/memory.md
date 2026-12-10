# Project memory

## Product intent & audience

- "Loan Management System" — a college exam project; must be simple, readable, and explainable line by line.
- Core CRUD app: add loans, list/filter/search them, update status, delete, plus summary stats.
- Now includes email/password authentication: sign in and sign up on one page; each account sees only its own loans.

## Brand personality & voice

- Educational and plain: simple English comments above every function/important line.

## Visual design & UX direction

- Plain CSS in separate files with simple class names; flexbox layout; hover effects on buttons and table rows; responsive/mobile-friendly stacking.
- Live EMI display under the form as user types; color-coded status dropdown; delete confirmation popup; simple red validation error messages.
- Auth page is a card matching the app's look; header shows signed-in email + Sign Out button; toggle between sign in/sign up via a link below the form.
- Avoid: Tailwind, UI libraries, TypeScript, Redux/Context.

## Decisions, constraints & rationale

- Stack: React + Vite, plain JavaScript (.jsx), only `useState`/`useEffect`, sole dependencies `@supabase/supabase-js` (auth + DB).
- File structure: `App.jsx`, `supabaseClient.js`, `components/LoanForm.jsx`, `components/LoanList.jsx`, `components/Summary.jsx`, auth component (sign in/up page), `App.css`, plus README.
- EMI formula: r = annualRate/12/100; EMI = P * r * (1+r)^n / ((1+r)^n - 1), written in a comment.
- Loan fields: borrower name (required), phone (required), amount (min 1000), interest rate %/yr, tenure months, purpose dropdown (Education, Home, Vehicle, Business, Personal).
- Status flow: Pending (default) → Approved / Rejected / Closed; changes saved instantly to DB.
- Summary cards: total loans, total amount lent (Approved only), Pending count, Closed count.
- Supabase `loans` table: id bigint identity PK, borrower_name, phone, amount numeric, interest_rate numeric, tenure_months int, purpose, status default 'Pending', created_at timestamptz, plus a user id column linking rows to accounts. RLS enforces per-user ownership (anon open policies were replaced by ownership-scoped access).
- Auth: Supabase email/password; sign up signs the user in immediately (no email confirmation); minimum password length 6. Session checked on load in `App.jsx`; auth page shown when signed out.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` read in `supabaseClient.js`.
- All Supabase calls use async/await wrapped in try/catch with on-screen error messages.
- Two pre-existing demo loans have no owning user and remain visible to everyone as shared rows; all new loans are private to the creating account.
- README covers run steps, SQL-first order, one-line file descriptions.

## Open questions & assumptions

- Simple 6-char password rule accepted as exam-appropriate (no stricter validation).
- Shared/orphaned demo rows visible to all users — user may eventually want them removed or assigned.
- Exact style of delete confirmation popup still not pinned down.
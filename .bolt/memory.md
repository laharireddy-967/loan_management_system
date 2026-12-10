# Project memory

## Product intent & audience

- "Loan Management System" — a college exam project; must be simple, readable, and explainable line by line.
- Core CRUD app: add loans, list/filter/search them, update status, delete, plus summary stats.

## Brand personality & voice

- Educational and plain: simple English comments above every function/important line.

## Visual design & UX direction

- Plain CSS in separate files with simple class names; flexbox layout; hover effects on buttons and table rows; responsive/mobile-friendly stacking.
- Live EMI display under the form as user types; color-coded status dropdown; delete confirmation popup; simple red validation error messages.
- Avoid: Tailwind, UI libraries, TypeScript, Redux/Context.

## Decisions, constraints & rationale

- Stack: React + Vite, plain JavaScript (.jsx), only `useState`/`useEffect`, sole dependency `@supabase/supabase-js`.
- File structure fixed: `App.jsx`, `supabaseClient.js`, `components/LoanForm.jsx`, `components/LoanList.jsx`, `components/Summary.jsx`, `App.css`, plus README.
- EMI formula: r = annualRate/12/100; EMI = P * r * (1+r)^n / ((1+r)^n - 1), written in a comment.
- Loan fields: borrower name (required), phone (required), amount (min 1000), interest rate %/yr, tenure months, purpose dropdown (Education, Home, Vehicle, Business, Personal).
- Status flow: Pending (default) → Approved / Rejected / Closed; changes saved instantly to DB.
- Summary cards: total loans, total amount lent (Approved only), Pending count, Closed count.
- Supabase: `loans` table (id bigint identity PK, borrower_name, phone, amount numeric, interest_rate numeric, tenure_months int, purpose, status default 'Pending', created_at timestamptz); RLS enabled with open anon select/insert/update/delete policies (demo only). Table already created in Supabase.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` read in `supabaseClient.js`.
- All Supabase calls use async/await wrapped in try/catch with on-screen error messages.
- README covers run steps, SQL-first order, one-line file descriptions.

## Open questions & assumptions

- No auth; anon-key demo security is accepted as exam-appropriate.
- Delete uses a confirmation popup; exact confirmation style may not be pinned down yet.
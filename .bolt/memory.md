# Project memory

## Product intent & audience

- "Loan Management System" — a college exam project; must be simple, readable, and explainable line by line.
- Core CRUD app: add loans, list/filter/search them, update status, delete, plus summary stats.
- Email/password authentication: each account sees only its own loans.
- Sign up requires email verification: a 6-digit OTP is emailed and the account activates only after entering the correct code, so invalid/misspelled emails can't register.

## Brand personality & voice

- Educational and plain: simple English comments above every function/important line.

## Visual design & UX direction

- Plain CSS in separate files with simple class names; flexbox layout; hover effects on buttons and table rows; responsive/mobile-friendly stacking.
- Live EMI display under the form as user types; color-coded status dropdown; delete confirmation popup; simple red validation error messages.
- Auth page is a card matching the app's look; header shows signed-in email + Sign Out button; toggle between sign in/sign up via a link below the form.
- Sign up flow has a second "Enter Verification Code" screen after form submission, plus a Resend code link and a back link to the sign up form; sign in remains email+password only.
- Verification screen explains both paths: type the 6-digit code, or click a confirmation link if the email contains one.
- Auth errors are specific: expired code → "expired — resend it"; wrong code → "not correct — retype it", instead of vague messages.
- Avoid: Tailwind, UI libraries, TypeScript, Redux/Context.

## Decisions, constraints & rationale

- Stack: React + Vite, plain JavaScript (.jsx), only `useState`/`useEffect`, sole dependency `@supabase/supabase-js` (auth + DB).
- File structure: `App.jsx`, `supabaseClient.js`, `components/LoanForm.jsx`, `components/LoanList.jsx`, `components/Summary.jsx`, auth component (sign in / sign up / OTP verification), `App.css`, plus README.
- EMI formula: r = annualRate/12/100; EMI = P * r * (1+r)^n / ((1+r)^n - 1), written in a comment.
- Loan fields: borrower name (required), phone (required), amount (min 1000), interest rate %/yr, tenure months, purpose dropdown (Education, Home, Vehicle, Business, Personal).
- Status flow: Pending (default) → Approved / Rejected / Closed; changes saved instantly to DB.
- Summary cards: total loans, total amount lent (Approved only), Pending count, Closed count.
- Supabase `loans` table: id bigint identity PK, borrower_name, phone, amount numeric, interest_rate numeric, tenure_months int, purpose, status default 'Pending', created_at timestamptz, plus a user id column linking rows to accounts. RLS enforces per-user ownership.
- Auth: Supabase email/password with email OTP confirmation. Root cause of "OTP not working": Supabase's default Confirm signup email template contains a **link, not the token** — no code to type. Fix is dashboard-side (Authentication → Emails → Templates → Confirm signup), body must render `{{ .Token }}` (e.g. "Your verification code is: <strong>{{ .Token }}</strong>"). App code handles both token entry and link fallback; "Confirm email" must be ON in Supabase Auth settings. Minimum password length 6. Session checked on load in `App.jsx`; auth page shown when signed out.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` read in `supabaseClient.js`.
- All Supabase calls use async/await wrapped in try/catch with on-screen error messages.
- Two pre-existing demo loans have no owning user and remain visible to everyone as shared rows; all new loans are private to the creating account.
- README covers run steps, SQL-first order, one-line file descriptions.

## Open questions & assumptions

- OTP flow fixed via Supabase email template change (dashboard-side); needs one real-email test in preview to confirm codes now arrive and verify.
- Simple 6-char password rule accepted as exam-appropriate (no stricter validation).
- Shared/orphaned demo rows visible to all users — user may eventually want them removed or assigned.
- Exact style of delete confirmation popup still not pinned down.
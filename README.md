# Loan Management System

A simple React (Vite) + Supabase app to manage loans — built for a college exam.
It supports Add (Create), List (Read), Status Update, and Delete, with a live EMI
calculator, status filter, search, and summary cards.

## 1. Run the project

```bash
npm install
npm run dev
```

Open the URL shown in the terminal (usually http://localhost:5173).

## 2. SQL to run first (already applied)

Run this in the Supabase SQL Editor before starting the app:

```sql
-- Create the loans table
CREATE TABLE IF NOT EXISTS loans (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  borrower_name text NOT NULL,
  phone text NOT NULL,
  amount numeric NOT NULL,
  interest_rate numeric NOT NULL DEFAULT 0,
  tenure_months integer NOT NULL,
  purpose text NOT NULL DEFAULT 'Personal',
  status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;

-- Allow the anon (demo) role to read, insert, update and delete
GRANT SELECT, INSERT, UPDATE, DELETE ON loans TO anon, authenticated;

CREATE POLICY "Anyone can view loans" ON loans
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Anyone can add loans" ON loans
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Anyone can edit loans" ON loans
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Anyone can delete loans" ON loans
  FOR DELETE TO anon, authenticated USING (true);
```

Note: these policies allow full access for everyone — they are for the exam demo only.

## 3. What each file does

- `src/main.jsx` — starts React and renders the App into the page.
- `src/App.jsx` — the main component: loads all loans from Supabase and lays out the page.
- `src/supabaseClient.js` — creates the single shared Supabase connection using the URL and anon key.
- `src/components/LoanForm.jsx` — the Add Loan form with validation, the EMI formula, and the live EMI preview.
- `src/components/LoanList.jsx` — the loans table with the status dropdown (update), delete button, filter, and search.
- `src/components/Summary.jsx` — the four summary cards (total loans, total lent, pending, closed).
- `src/App.css` — all styling: layout with flexbox/grid, hover effects, and mobile responsiveness.

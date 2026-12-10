/*
# Create loans table for Loan Management System (demo, no auth)

1. New Tables
- `loans`
  - `id` (bigint, identity, primary key)
  - `borrower_name` (text, required) - the person taking the loan
  - `phone` (text, required) - contact phone number
  - `amount` (numeric, required) - loan amount
  - `interest_rate` (numeric, required) - annual interest rate percent
  - `tenure_months` (integer, required) - loan tenure in months
  - `purpose` (text) - Education, Home, Vehicle, Business, Personal
  - `status` (text, default 'Pending') - Pending, Approved, Rejected, Closed
  - `created_at` (timestamptz, default now())
2. Security
- Enable RLS on `loans`.
- Allow full CRUD for anon + authenticated because this is an exam demo with no sign-in.
*/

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

ALTER TABLE loans ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON loans TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can view loans" ON loans;
CREATE POLICY "Anyone can view loans" ON loans
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Anyone can add loans" ON loans;
CREATE POLICY "Anyone can add loans" ON loans
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can edit loans" ON loans;
CREATE POLICY "Anyone can edit loans" ON loans
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can delete loans" ON loans;
CREATE POLICY "Anyone can delete loans" ON loans
FOR DELETE TO anon, authenticated USING (true);

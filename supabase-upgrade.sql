-- Upgrade the existing Loan Management System database.
-- This file is also read by scripts/setup-supabase.mjs.

-- Add the new loan fields and owner column.
ALTER TABLE public.loans
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE;

-- Keep the default and foreign key correct if user_id already exists.
ALTER TABLE public.loans
  ALTER COLUMN user_id SET DEFAULT auth.uid();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'loans_user_id_fkey'
      AND conrelid = 'public.loans'::regclass
  ) THEN
    ALTER TABLE public.loans
      ADD CONSTRAINT loans_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create payment records for each loan.
CREATE TABLE IF NOT EXISTS public.payments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  loan_id bigint REFERENCES public.loans(id) ON DELETE CASCADE,
  user_id uuid DEFAULT auth.uid(),
  amount numeric,
  payment_date date,
  note text,
  created_at timestamptz DEFAULT now()
);

-- Turn on Row Level Security for both tables.
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Remove old policies found in the live project.
-- {{DROP_OLD_POLICIES}}

-- Create policies for authenticated users only.
CREATE POLICY "loan_select_own" ON public.loans
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "loan_insert_own" ON public.loans
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "loan_update_own" ON public.loans
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "loan_delete_own" ON public.loans
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "payment_select_own" ON public.payments
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "payment_insert_own" ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "payment_update_own" ON public.payments
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "payment_delete_own" ON public.payments
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Allow only authenticated role access.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loans TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;

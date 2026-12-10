/*
# Add per-user ownership to loans (multi-user)

1. Modified Tables
- `loans`
  - Added `user_id` (uuid, nullable, defaults to the signed-in user).
  - Existing demo rows keep user_id = NULL so they stay visible as before.
2. Security
- Policies now scope rows to the signed-in user:
  - SELECT: rows the user owns OR rows with no owner (shared demo rows).
  - INSERT: user must own the row (filled automatically from the session).
  - UPDATE / DELETE: only rows the user owns.
*/

-- Add the owner column. Defaults to the signed-in user so frontend inserts
-- do not need to pass user_id themselves.
ALTER TABLE loans
  ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid();

-- Replace the open demo policies with owner-scoped ones.
DROP POLICY IF EXISTS "Anyone can view loans" ON loans;
CREATE POLICY "Users can view own loans" ON loans
FOR SELECT TO authenticated
USING (auth.uid() = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Anyone can add loans" ON loans;
CREATE POLICY "Users can add own loans" ON loans
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can edit loans" ON loans;
CREATE POLICY "Users can edit own loans" ON loans
FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can delete loans" ON loans;
CREATE POLICY "Users can delete own loans" ON loans
FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Optional license on tools (backward compatible)
ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS license text;

-- Per-user custom categories
CREATE TABLE IF NOT EXISTS public.user_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_categories_name_trim CHECK (length(trim(name)) > 0)
);

CREATE INDEX IF NOT EXISTS user_categories_user_id_idx
  ON public.user_categories (user_id);

CREATE UNIQUE INDEX IF NOT EXISTS user_categories_user_lower_name_uidx
  ON public.user_categories (user_id, lower(name));

ALTER TABLE public.user_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own categories" ON public.user_categories;
CREATE POLICY "Users can view own categories"
  ON public.user_categories FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own categories" ON public.user_categories;
CREATE POLICY "Users can insert own categories"
  ON public.user_categories FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own categories" ON public.user_categories;
CREATE POLICY "Users can update own categories"
  ON public.user_categories FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own categories" ON public.user_categories;
CREATE POLICY "Users can delete own categories"
  ON public.user_categories FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

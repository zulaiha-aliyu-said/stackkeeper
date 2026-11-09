-- Soft-archive stacks so Agency users can free active slots without deleting tools
ALTER TABLE public.stacks
  ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS stacks_user_archived_idx
  ON public.stacks (user_id, archived);

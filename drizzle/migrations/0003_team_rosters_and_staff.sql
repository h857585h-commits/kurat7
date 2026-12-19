ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS achievements jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS administrators jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS assistant_coaches jsonb NOT NULL DEFAULT '[]'::jsonb;

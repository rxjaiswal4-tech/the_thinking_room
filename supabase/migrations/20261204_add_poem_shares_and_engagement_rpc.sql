-- ==============================================================================
-- Migration: Add Shares Column & Safe Public Engagement RPC on Poems Table
-- Description:
--   1. Adds 'shares' counter column to 'poems' table (alongside 'likes' & 'comments').
--   2. Creates an index to support engagement-aware feed sorting.
--   3. Adds a SECURITY DEFINER RPC 'increment_poem_engagement' so visitors can
--      safely like, unlike, or share poems without granting broad UPDATE access.
-- ==============================================================================

ALTER TABLE IF EXISTS public.poems
ADD COLUMN IF NOT EXISTS shares INTEGER NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS public.poems
ADD COLUMN IF NOT EXISTS likes INTEGER NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS public.poems
ADD COLUMN IF NOT EXISTS comments INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_poems_engagement
  ON public.poems (shares DESC, likes DESC, created_at DESC);

CREATE OR REPLACE FUNCTION public.increment_poem_engagement(
  p_poem_id UUID,
  p_metric TEXT,
  p_delta INTEGER DEFAULT 1
)
RETURNS TABLE(likes INTEGER, shares INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  safe_delta INTEGER;
BEGIN
  -- Clamp delta to prevent abuse (-1 or +1 per interaction)
  safe_delta := GREATEST(-1, LEAST(1, COALESCE(p_delta, 1)));

  IF p_metric = 'likes' THEN
    UPDATE public.poems
    SET likes = GREATEST(0, COALESCE(public.poems.likes, 0) + safe_delta)
    WHERE id = p_poem_id;
  ELSIF p_metric = 'shares' THEN
    UPDATE public.poems
    SET shares = GREATEST(0, COALESCE(public.poems.shares, 0) + GREATEST(0, safe_delta))
    WHERE id = p_poem_id;
  END IF;

  RETURN QUERY
  SELECT COALESCE(p.likes, 0), COALESCE(p.shares, 0)
  FROM public.poems p
  WHERE p.id = p_poem_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_poem_engagement(UUID, TEXT, INTEGER) TO anon, authenticated;


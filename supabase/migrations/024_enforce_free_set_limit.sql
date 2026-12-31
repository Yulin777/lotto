-- The ten-set free limit lived only in the client (#35): nothing stopped a
-- signed-in caller from inserting rows directly through the API. This enforces
-- it where the data is, so the limit holds regardless of which client wrote.
--
-- Pro is read from the subscriptions row, the same rule the app uses
-- (status active or trial, not expired). The trigger runs as the table owner so
-- it can read subscriptions even though the caller can only read their own row.

CREATE OR REPLACE FUNCTION public.free_set_limit()
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$ SELECT 10 $$;

CREATE OR REPLACE FUNCTION public.is_pro_user(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.subscriptions s
    WHERE s.user_id = p_user_id
      AND s.status IN ('active', 'trial')
      AND (s.expires_at IS NULL OR s.expires_at > now())
  );
$$;

REVOKE ALL ON FUNCTION public.is_pro_user(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.is_pro_user(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_free_set_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  owned integer;
BEGIN
  IF public.is_pro_user(NEW.user_id) THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO owned FROM public.sets WHERE user_id = NEW.user_id;

  IF owned >= public.free_set_limit() THEN
    RAISE EXCEPTION 'free set limit reached (% sets)', public.free_set_limit()
      USING ERRCODE = 'check_violation',
            HINT = 'Upgrade to Pro to save more sets.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_free_set_limit ON public.sets;
CREATE TRIGGER enforce_free_set_limit
  BEFORE INSERT ON public.sets
  FOR EACH ROW EXECUTE FUNCTION public.enforce_free_set_limit();

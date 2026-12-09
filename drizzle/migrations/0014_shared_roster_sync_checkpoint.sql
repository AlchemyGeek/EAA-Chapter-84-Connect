CREATE TABLE public.roster_sync_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  synced_at timestamptz NOT NULL DEFAULT now(),
  synced_by uuid,
  synced_by_name text,
  payments_marked integer NOT NULL DEFAULT 0
);
CREATE INDEX roster_sync_checkpoints_synced_at_idx ON public.roster_sync_checkpoints (synced_at DESC);

GRANT SELECT ON public.roster_sync_checkpoints TO authenticated;
GRANT ALL ON public.roster_sync_checkpoints TO service_role;
ALTER TABLE public.roster_sync_checkpoints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Officers and admins can view sync checkpoints"
  ON public.roster_sync_checkpoints FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (SELECT public.is_officer((SELECT auth.jwt()) ->> 'email'))
  );

CREATE OR REPLACE FUNCTION public.mark_roster_data_synced()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _email text := auth.jwt() ->> 'email';
  _name text;
  _marked integer;
  _synced_at timestamptz;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role) OR public.is_officer(_email)
  ) THEN
    RAISE EXCEPTION 'Officer access required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.dues_payments SET exported = true WHERE exported = false;
  GET DIAGNOSTICS _marked = ROW_COUNT;

  SELECT NULLIF(trim(concat_ws(' ', rm.first_name, rm.last_name)), '') INTO _name
  FROM public.roster_members rm
  WHERE lower(rm.email) = lower(_email)
  ORDER BY rm.key_id
  LIMIT 1;

  INSERT INTO public.roster_sync_checkpoints (synced_by, synced_by_name, payments_marked)
  VALUES (auth.uid(), COALESCE(_name, _email), _marked)
  RETURNING synced_at INTO _synced_at;

  RETURN _synced_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_roster_data_synced() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_roster_data_synced() TO authenticated, service_role;
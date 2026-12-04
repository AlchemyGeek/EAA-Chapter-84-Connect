CREATE OR REPLACE FUNCTION public.delete_incomplete_application(_application_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _processed boolean;
  _roster_key_id integer;
  _member_type text;
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_officer(auth.jwt() ->> 'email')
  ) THEN
    RAISE EXCEPTION 'Not authorized to delete applications' USING ERRCODE = '42501';
  END IF;

  SELECT processed, roster_key_id
  INTO _processed, _roster_key_id
  FROM public.new_member_applications
  WHERE id = _application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found' USING ERRCODE = 'P0002';
  END IF;

  IF _processed THEN
    RAISE EXCEPTION 'Completed applications cannot be deleted' USING ERRCODE = '23514';
  END IF;

  IF _roster_key_id IS NOT NULL THEN
    SELECT member_type
    INTO _member_type
    FROM public.roster_members
    WHERE key_id = _roster_key_id
    FOR UPDATE;

    IF FOUND AND _member_type IS DISTINCT FROM 'Prospect' THEN
      RAISE EXCEPTION 'The linked roster record is no longer a Prospect and cannot be deleted' USING ERRCODE = '23514';
    END IF;

    IF FOUND THEN
      DELETE FROM public.dues_payments WHERE key_id = _roster_key_id;
      DELETE FROM public.member_engagement_events WHERE key_id = _roster_key_id;
      DELETE FROM public.badge_deliveries WHERE key_id = _roster_key_id;
    END IF;
  END IF;

  DELETE FROM public.new_member_applications WHERE id = _application_id;

  IF _roster_key_id IS NOT NULL THEN
    DELETE FROM public.roster_members
    WHERE key_id = _roster_key_id AND member_type = 'Prospect';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_incomplete_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_incomplete_application(uuid) TO authenticated, service_role;
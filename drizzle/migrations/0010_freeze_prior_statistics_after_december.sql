CREATE OR REPLACE FUNCTION public.membership_statistics_snapshot(_year integer)
RETURNS TABLE (
  first_name text,
  last_name text,
  current_standing text,
  expiration_date date,
  date_added date,
  created_at timestamp with time zone,
  udf1_text text,
  member_type text,
  snapshot_imported_at timestamp with time zone
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'officer'::public.app_role)
    OR public.is_officer(auth.jwt() ->> 'email')
  ) THEN
    RAISE EXCEPTION 'Officer access required' USING ERRCODE = '42501';
  END IF;

  IF _year < 2026 THEN
    RAISE EXCEPTION 'Membership Statistics begins in 2026' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH selected_import AS (
    SELECT ri.id, ri.imported_at
    FROM public.roster_imports ri
    WHERE ri.status = 'completed'
      AND ri.imported_at >= make_timestamptz(_year, 1, 1, 0, 0, 0, 'UTC')
      AND ri.imported_at < make_timestamptz(_year + 1, 1, 1, 0, 0, 0, 'UTC')
    ORDER BY ri.imported_at DESC
    LIMIT 1
  )
  SELECT
    rms.snapshot ->> 'first_name',
    rms.snapshot ->> 'last_name',
    rms.snapshot ->> 'current_standing',
    NULLIF(rms.snapshot ->> 'expiration_date', '')::date,
    NULLIF(rms.snapshot ->> 'date_added', '')::date,
    NULLIF(rms.snapshot ->> 'created_at', '')::timestamptz,
    rms.snapshot ->> 'udf1_text',
    rms.snapshot ->> 'member_type',
    si.imported_at
  FROM selected_import si
  JOIN public.roster_member_snapshots rms ON rms.import_id = si.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.membership_statistics_snapshot(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.membership_statistics_snapshot(integer) TO authenticated, service_role;
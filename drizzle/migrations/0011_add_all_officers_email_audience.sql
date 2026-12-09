DO $migration$
DECLARE
  definition text;
BEGIN
  SELECT pg_get_functiondef('public.officer_email_audience(text)'::regprocedure) INTO definition;
  IF position('IF _audience = ''active_all'' THEN' IN definition) = 0 THEN
    RAISE EXCEPTION 'Expected audience branch not found';
  END IF;
  definition := replace(definition, 'IF _audience = ''active_all'' THEN', $branch$IF _audience = 'all_officers' THEN
    RETURN QUERY
      SELECT DISTINCT lower(trim(rm.email))::text
      FROM public.roster_members rm
      WHERE EXISTS (SELECT 1 FROM public.chapter_leadership cl WHERE cl.key_id = rm.key_id)
        AND rm.email IS NOT NULL AND trim(rm.email) <> ''
      ORDER BY 1;
  ELSIF _audience = 'active_all' THEN$branch$);
  EXECUTE definition;

  SELECT pg_get_functiondef('public.officer_email_audience_missing_count(text)'::regprocedure) INTO definition;
  IF position('IF _audience = ''active_all'' THEN' IN definition) = 0 THEN
    RAISE EXCEPTION 'Expected missing-count branch not found';
  END IF;
  definition := replace(definition, 'IF _audience = ''active_all'' THEN', $branch$IF _audience = 'all_officers' THEN
    SELECT COUNT(*) INTO _count FROM public.roster_members rm
    WHERE EXISTS (SELECT 1 FROM public.chapter_leadership cl WHERE cl.key_id = rm.key_id)
      AND (rm.email IS NULL OR trim(rm.email) = '');
  ELSIF _audience = 'active_all' THEN$branch$);
  EXECUTE definition;
END;
$migration$;
REVOKE ALL ON FUNCTION public.officer_email_audience(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.officer_email_audience(text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.officer_email_audience_missing_count(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.officer_email_audience_missing_count(text) TO authenticated, service_role;
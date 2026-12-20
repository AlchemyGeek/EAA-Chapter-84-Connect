CREATE OR REPLACE FUNCTION public.flyboard_sync_participation(_flight uuid,_correct boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _count integer; _changed integer; _on date; _milestone record;
BEGIN
  -- Several flights can finish in one transaction; only one may advance the shared patch.
  PERFORM pg_advisory_xact_lock(hashtext('flyboard-many-wings'));
  SELECT count(*)::integer INTO _count FROM public.flyboard_member_totals
    WHERE member_key_id IS NOT NULL AND flights_count>0;
  SELECT f.flight_date INTO _on FROM public.flyboard_real_flights() f WHERE f.id=_flight;
  _on:=COALESCE(_on,(now() AT TIME ZONE 'America/Los_Angeles')::date);

  UPDATE public.flyboard_patch_milestones m
    SET earned_on=_on,flight_id=_flight,awarded_at=now()
    WHERE m.patch_id='many-wings' AND m.earned_on IS NULL AND m.threshold<=_count;
  GET DIAGNOSTICS _changed=ROW_COUNT;

  -- Clear only earned milestones that are no longer supported; keep every future target.
  IF _correct THEN
    DELETE FROM public.flyboard_patch_milestones WHERE patch_id='many-wings' AND threshold>_count AND earned_on IS NOT NULL;
    INSERT INTO public.flyboard_patch_milestones(patch_id,threshold)
    SELECT 'many-wings',threshold FROM unnest(ARRAY[5,10,25,50,75,100]) AS thresholds(threshold)
    ON CONFLICT(patch_id,threshold) DO NOTHING;
  END IF;

  IF _changed>0 OR _correct THEN
    SELECT m.threshold,m.earned_on,m.flight_id,m.awarded_at INTO _milestone
      FROM public.flyboard_patch_milestones m
      WHERE m.patch_id='many-wings' AND m.earned_on IS NOT NULL
      ORDER BY m.threshold DESC LIMIT 1;
    IF NOT FOUND THEN
      DELETE FROM public.flyboard_patch_awards WHERE patch_id='many-wings' AND member_key_id IS NULL;
    ELSE
      INSERT INTO public.flyboard_patch_awards(patch_id,member_key_id,tier,flight_id,earner_key_id,earned_on,detail,updated_at)
      VALUES('many-wings',NULL,1,_milestone.flight_id,NULL,_milestone.earned_on,'reached '||_milestone.threshold||' participating members',CASE WHEN _correct THEN _milestone.awarded_at ELSE now() END)
      ON CONFLICT(patch_id) WHERE member_key_id IS NULL DO UPDATE SET
        tier=1,flight_id=EXCLUDED.flight_id,earner_key_id=NULL,earned_on=EXCLUDED.earned_on,detail=EXCLUDED.detail,
        updated_at=CASE WHEN _correct THEN public.flyboard_patch_awards.updated_at ELSE now() END;
    END IF;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_sync_participation(uuid,boolean) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_sync_participation(uuid,boolean) TO service_role;

INSERT INTO public.flyboard_patch_milestones(patch_id,threshold)
SELECT 'many-wings',threshold FROM unnest(ARRAY[5,10,25,50,75,100]) AS thresholds(threshold)
ON CONFLICT(patch_id,threshold) DO NOTHING;

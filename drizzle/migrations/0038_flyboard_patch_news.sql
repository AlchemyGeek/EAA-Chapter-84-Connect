ALTER TABLE public.flyboard_member_settings
  ADD COLUMN patches_seen_at timestamptz,
  ADD COLUMN chapter_patches_seen_at timestamptz;

CREATE FUNCTION public.flyboard_patch_news() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id(); s public.flyboard_member_settings; _mine_since timestamptz; _chapter_since timestamptz; result jsonb;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  IF _m IS NULL THEN RETURN jsonb_build_object('mine','[]'::jsonb,'chapter','[]'::jsonb); END IF;
  SELECT * INTO s FROM public.flyboard_member_settings WHERE key_id=_m;
  -- The one-time welcome presents a member's first patches; celebrations start after it.
  IF s.welcomed_at IS NOT NULL THEN _mine_since:=GREATEST(COALESCE(s.patches_seen_at,s.welcomed_at),now()-interval '30 days'); END IF;
  _chapter_since:=GREATEST(s.chapter_patches_seen_at,now()-interval '14 days');
  SELECT jsonb_build_object(
    'mine',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY a.updated_at DESC,p.sort_order,p.id)
      FROM public.flyboard_patch_awards a JOIN public.flyboard_patches p ON p.id=a.patch_id
      WHERE a.member_key_id=_m AND _mine_since IS NOT NULL AND a.updated_at>_mine_since),'[]'::jsonb),
    'chapter',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY a.updated_at DESC,p.sort_order,p.id)
      FROM public.flyboard_patch_awards a JOIN public.flyboard_patches p ON p.id=a.patch_id
      WHERE a.member_key_id IS NULL AND p.scope='chapter' AND a.updated_at>_chapter_since),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_patch_news() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_patch_news() TO authenticated,service_role;

CREATE FUNCTION public.flyboard_patch_news_seen(_scope text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id();
BEGIN
  IF NOT public.flyboard_is_officer() OR _m IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
  IF _scope='pilot' THEN
    INSERT INTO public.flyboard_member_settings(key_id,patches_seen_at) VALUES(_m,now()) ON CONFLICT(key_id) DO UPDATE SET patches_seen_at=now();
  ELSIF _scope='chapter' THEN
    INSERT INTO public.flyboard_member_settings(key_id,chapter_patches_seen_at) VALUES(_m,now()) ON CONFLICT(key_id) DO UPDATE SET chapter_patches_seen_at=now();
  ELSE
    RAISE EXCEPTION 'Unknown scope';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_patch_news_seen(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_patch_news_seen(text) TO authenticated,service_role;
ALTER TABLE public.member_images ADD COLUMN is_hero boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX member_images_one_hero_per_member ON public.member_images (key_id) WHERE is_hero;

CREATE OR REPLACE FUNCTION public.member_images_single_hero()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.is_hero AND (TG_OP = 'INSERT' OR NOT OLD.is_hero OR OLD.key_id IS DISTINCT FROM NEW.key_id) THEN
    UPDATE public.member_images SET is_hero = false
    WHERE key_id = NEW.key_id AND is_hero AND id <> NEW.id;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER member_images_single_hero
BEFORE INSERT OR UPDATE OF is_hero, key_id ON public.member_images
FOR EACH ROW EXECUTE FUNCTION public.member_images_single_hero();

CREATE OR REPLACE FUNCTION public.flyboard_profile_badges(_key_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _m integer := public.flyboard_current_key_id(); _self boolean;
BEGIN
  IF auth.uid() IS NULL OR _key_id IS NULL THEN RETURN '[]'::jsonb; END IF;
  _self := _m IS NOT NULL AND _m = _key_id;
  IF NOT _self THEN
    IF NOT public.flyboard_is_officer() THEN RETURN '[]'::jsonb; END IF;
    IF NOT COALESCE((SELECT s.show_name FROM public.flyboard_member_settings s WHERE s.key_id = _key_id), true) THEN RETURN '[]'::jsonb; END IF;
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(public.flyboard_patch_json(p, a, NULL) || jsonb_build_object('is_new', false) ORDER BY p.sort_order, p.id)
    FROM public.flyboard_patch_awards a
    JOIN public.flyboard_patches p ON p.id = a.patch_id
    WHERE a.member_key_id = _key_id AND a.tier >= 1
  ), '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.flyboard_profile_badges(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.flyboard_profile_badges(integer) TO authenticated, service_role;
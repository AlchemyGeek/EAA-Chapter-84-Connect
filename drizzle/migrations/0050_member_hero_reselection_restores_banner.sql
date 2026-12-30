CREATE OR REPLACE FUNCTION public.member_images_single_hero()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.is_hero THEN
    UPDATE public.member_images SET is_hero = false
    WHERE key_id = NEW.key_id AND is_hero AND id <> NEW.id;

    UPDATE public.member_chapter_data SET hero_image_removed = false
    WHERE key_id = NEW.key_id;
  END IF;
  RETURN NEW;
END;
$$;
ALTER TABLE public.member_chapter_data
  ADD COLUMN hero_image_removed boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.member_images_single_hero()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.is_hero AND (TG_OP = 'INSERT' OR NOT OLD.is_hero OR OLD.key_id IS DISTINCT FROM NEW.key_id) THEN
    UPDATE public.member_images SET is_hero = false
    WHERE key_id = NEW.key_id AND is_hero AND id <> NEW.id;

    UPDATE public.member_chapter_data SET hero_image_removed = false
    WHERE key_id = NEW.key_id;
  END IF;
  RETURN NEW;
END;
$$;
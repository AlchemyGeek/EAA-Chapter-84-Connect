ALTER TABLE public.buddy_assignments
  DROP CONSTRAINT buddy_assignments_volunteer_key_id_fkey,
  ADD CONSTRAINT buddy_assignments_volunteer_key_id_fkey
    FOREIGN KEY (volunteer_key_id) REFERENCES public.buddy_volunteers(key_id)
    ON UPDATE CASCADE ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.move_member_chapter_records(_old_key_id integer, _new_key_id integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _target record;
  _rows integer;
  _moved integer := 0;
BEGIN
  IF _old_key_id IS NULL OR _new_key_id IS NULL OR _old_key_id = _new_key_id THEN
    RAISE EXCEPTION 'Two different member numbers are required' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.roster_members WHERE key_id = _old_key_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member % is not in the roster', _old_key_id USING ERRCODE = 'P0002';
  END IF;
  PERFORM 1 FROM public.roster_members WHERE key_id = _new_key_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member % is not in the roster', _new_key_id USING ERRCODE = 'P0002';
  END IF;

  -- Live member references: any column tied to the roster by a foreign key, plus
  -- whole-number columns named key_id or *_key_id. Roster history keeps its original numbers.
  -- Tables that other tables point at go first so their dependants follow them.
  FOR _target IN
    SELECT c.oid::regclass AS tbl, a.attname AS col
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND c.relname NOT IN ('roster_members', 'roster_member_snapshots', 'roster_import_changes')
      AND (
        (a.atttypid IN ('int4'::regtype, 'int8'::regtype)
          AND (a.attname = 'key_id' OR a.attname LIKE '%\_key\_id'))
        OR EXISTS (
          SELECT 1 FROM pg_constraint k
          WHERE k.contype = 'f'
            AND k.conrelid = c.oid
            AND k.confrelid = 'public.roster_members'::regclass
            AND a.attnum = ANY (k.conkey)
        )
      )
    ORDER BY EXISTS (
        SELECT 1 FROM pg_constraint k WHERE k.contype = 'f' AND k.confrelid = c.oid
      ) DESC, c.relname, a.attname
  LOOP
    EXECUTE format('UPDATE %s SET %I = $2 WHERE %I = $1', _target.tbl, _target.col, _target.col)
      USING _old_key_id, _new_key_id;
    GET DIAGNOSTICS _rows = ROW_COUNT;
    _moved := _moved + _rows;
  END LOOP;

  DELETE FROM public.roster_members WHERE key_id = _old_key_id;
  RETURN _moved;
END;
$function$;

REVOKE ALL ON FUNCTION public.move_member_chapter_records(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.move_member_chapter_records(integer, integer) TO service_role;
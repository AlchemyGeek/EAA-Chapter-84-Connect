-- Self-rolling-back checks for the roster database rules. Run each DO block as a
-- data change; a pass ends with the error "ALL CHECKS PASSED ... rolled back on purpose",
-- so nothing is ever saved. Test members use key_id 990000001 / 990000002.

-- 1. Payment note follows payments; 2. chapter records move with a renumbered member.
DO $$
DECLARE
  o integer := 990000001; n integer := 990000002;
  app uuid; p1 uuid; p2 uuid; note text; moved integer; cnt integer;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
  INSERT INTO roster_members (key_id, first_name, last_name, member_type, current_standing, udf1_text) VALUES (o, 'Zztest', 'Old', 'Prospect', 'Active', '02/01/26 $20/??');
  INSERT INTO roster_members (key_id, first_name, last_name, member_type, current_standing) VALUES (n, 'Zztest', 'New', 'Regular', 'Active');

  INSERT INTO dues_payments (key_id, payment_date, amount, method, method_code, new_expiration_date) VALUES (o, '2026-03-12', 20, 'Check', 'check', '2027-03-09') RETURNING id INTO p1;
  SELECT udf1_text INTO note FROM roster_members WHERE key_id = o;
  IF note IS DISTINCT FROM '03/12/2026 $20/check' THEN RAISE EXCEPTION 'FAIL create: %', note; END IF;
  UPDATE dues_payments SET payment_date = '2026-04-02', amount = 12.5 WHERE id = p1;
  SELECT udf1_text INTO note FROM roster_members WHERE key_id = o;
  IF note IS DISTINCT FROM '04/02/2026 $12.5/check' THEN RAISE EXCEPTION 'FAIL edit latest: %', note; END IF;
  INSERT INTO dues_payments (key_id, payment_date, amount, method, method_code, new_expiration_date) VALUES (o, '2026-12-08', 20, 'Square', 'sq', '2028-03-14') RETURNING id INTO p2;
  UPDATE dues_payments SET payment_date = '2026-05-05' WHERE id = p1;
  SELECT udf1_text INTO note FROM roster_members WHERE key_id = o;
  IF note IS DISTINCT FROM '12/08/2026 $20/sq' THEN RAISE EXCEPTION 'FAIL edit older overwrote newer: %', note; END IF;
  DELETE FROM dues_payments WHERE id = p2;
  SELECT udf1_text INTO note FROM roster_members WHERE key_id = o;
  IF note IS DISTINCT FROM '05/05/2026 $12.5/check' THEN RAISE EXCEPTION 'FAIL delete latest: %', note; END IF;
  DELETE FROM dues_payments WHERE id = p1;
  SELECT udf1_text INTO note FROM roster_members WHERE key_id = o;
  IF note IS DISTINCT FROM '02/01/26 $20/??' THEN RAISE EXCEPTION 'FAIL delete only: %', note; END IF;
  INSERT INTO dues_payments (key_id, payment_date, amount, method, method_code, new_expiration_date) VALUES (o, '2026-06-01', 20, 'Cash', 'cash', '2027-03-09') RETURNING id INTO p1;
  INSERT INTO dues_payments (key_id, payment_date, amount, method, method_code, new_expiration_date) VALUES (o, '2026-06-01', 20, 'Cash', 'cash', '2028-03-14') RETURNING id INTO p2;
  DELETE FROM dues_payments WHERE id = p1;
  SELECT udf1_text INTO note FROM roster_members WHERE key_id = o;
  IF note IS DISTINCT FROM '06/01/2026 $20/cash' THEN RAISE EXCEPTION 'FAIL duplicate: %', note; END IF;

  INSERT INTO member_chapter_data (key_id, hidden_from_directory, pending_roster_update, application_status, internal_notes, volunteer_notes, chapter_payment_notes, chapter_payment_method) VALUES (o, true, NULL, NULL, NULL, NULL, NULL, NULL);
  INSERT INTO badge_deliveries (key_id, year) VALUES (o, 2026);
  INSERT INTO chapter_leadership (key_id, role) VALUES (o, 'Zz Test Role');
  INSERT INTO volunteering_opportunities (title, description, num_volunteers, status, created_by_key_id, created_by_name) VALUES ('zz', 'zz', 1, 'active', o, 'Zztest Old');
  INSERT INTO hangar_talk_posts (author_key_id, type, title, body) VALUES (o, 'fyi', 'zz', 'zz');
  INSERT INTO buddy_volunteers (key_id) VALUES (o);
  INSERT INTO new_member_applications (first_name, last_name, eaa_number, email, address, city, state, zip_code, quarter_applied, fee_amount) VALUES ('Zz', 'App', '0', 'zz-app@example.invalid', 'a', 'c', 'WA', '98000', 'Q4', 20) RETURNING id INTO app;
  INSERT INTO buddy_assignments (volunteer_key_id, application_id) VALUES (o, app);
  INSERT INTO roster_import_changes (import_id, key_id, change_type) SELECT id, o, 'modified' FROM roster_imports ORDER BY imported_at DESC LIMIT 1;

  moved := move_member_chapter_records(o, n);

  IF EXISTS (SELECT 1 FROM roster_members WHERE key_id = o) THEN RAISE EXCEPTION 'FAIL old roster row remains'; END IF;
  SELECT (SELECT count(*) FROM member_chapter_data WHERE key_id = n AND hidden_from_directory)
       + (SELECT count(*) FROM badge_deliveries WHERE key_id = n)
       + (SELECT count(*) FROM chapter_leadership WHERE key_id = n)
       + (SELECT count(*) FROM volunteering_opportunities WHERE created_by_key_id = n)
       + (SELECT count(*) FROM hangar_talk_posts WHERE author_key_id = n)
       + (SELECT count(*) FROM buddy_volunteers WHERE key_id = n)
       + (SELECT count(*) FROM buddy_assignments WHERE volunteer_key_id = n)
       + (SELECT count(*) FROM dues_payments WHERE key_id = n) INTO cnt;
  IF cnt <> 8 THEN RAISE EXCEPTION 'FAIL moved rows: % of 8', cnt; END IF;
  IF NOT EXISTS (SELECT 1 FROM roster_import_changes WHERE key_id = o) THEN RAISE EXCEPTION 'FAIL history was renumbered'; END IF;
  BEGIN
    PERFORM move_member_chapter_records(n, n);
    RAISE EXCEPTION 'FAIL same-number move accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  RAISE EXCEPTION 'ALL CHECKS PASSED (moved % rows) - rolled back on purpose', moved;
END $$;

-- 3. Marking data synced records one shared checkpoint; non-officers are refused.
DO $$
DECLARE admin_id uuid; admin_email text; ts timestamptz; who text; before integer; denied boolean := false;
BEGIN
  SELECT ur.user_id, u.email INTO admin_id, admin_email FROM user_roles ur JOIN auth.users u ON u.id = ur.user_id WHERE ur.role = 'admin' LIMIT 1;
  SELECT count(*) INTO before FROM roster_sync_checkpoints;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'email', 'nobody@example.invalid', 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM mark_roster_data_synced();
  EXCEPTION WHEN insufficient_privilege THEN denied := true;
  END;
  IF NOT denied THEN RAISE EXCEPTION 'FAIL non-officer allowed'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'email', admin_email, 'role', 'authenticated')::text, true);
  INSERT INTO roster_members (key_id, first_name, last_name, current_standing) VALUES (990000001, 'Zz', 'Test', 'Active');
  INSERT INTO dues_payments (key_id, payment_date, amount, method, method_code, new_expiration_date) VALUES (990000001, '2026-06-01', 20, 'Cash', 'cash', '2027-03-09');
  ts := mark_roster_data_synced();
  IF EXISTS (SELECT 1 FROM dues_payments WHERE NOT exported) THEN RAISE EXCEPTION 'FAIL payments left unmarked'; END IF;
  SELECT synced_by_name INTO who FROM roster_sync_checkpoints WHERE synced_at = ts AND payments_marked = 1 AND synced_by = admin_id;
  IF NOT FOUND OR (SELECT count(*) FROM roster_sync_checkpoints) <> before + 1 THEN RAISE EXCEPTION 'FAIL checkpoint not recorded once'; END IF;
  RAISE EXCEPTION 'ALL CHECKS PASSED (name recorded: %) - rolled back on purpose', (who IS NOT NULL);
END $$;

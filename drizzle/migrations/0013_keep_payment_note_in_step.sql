ALTER TABLE public.dues_payments ADD COLUMN previous_payment_note text;
COMMENT ON COLUMN public.dues_payments.previous_payment_note IS
  'Roster payment note (roster_members.udf1_text) before this payment was recorded; restored when the payment is deleted.';

CREATE OR REPLACE FUNCTION public.dues_payment_note(_payment_date date, _amount numeric, _method_code text)
RETURNS text
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  SELECT to_char(_payment_date, 'MM/DD/YYYY') || ' $' || trim_scale(_amount)::text || '/' || _method_code;
$function$;

UPDATE public.dues_payments p
SET previous_payment_note = (
  SELECT public.dues_payment_note(q.payment_date, q.amount, q.method_code)
  FROM public.dues_payments q
  WHERE q.key_id = p.key_id AND q.created_at < p.created_at
  ORDER BY q.created_at DESC
  LIMIT 1
)
WHERE p.previous_payment_note IS NULL
  AND EXISTS (
    SELECT 1 FROM public.dues_payments q WHERE q.key_id = p.key_id AND q.created_at < p.created_at
  );

CREATE OR REPLACE FUNCTION public.dues_payments_capture_previous_note()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.previous_payment_note IS NULL THEN
    SELECT rm.udf1_text INTO NEW.previous_payment_note
    FROM public.roster_members rm WHERE rm.key_id = NEW.key_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.dues_payments_sync_roster_note()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _old_note text;
  _new_note text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.roster_members
    SET udf1_text = public.dues_payment_note(NEW.payment_date, NEW.amount, NEW.method_code)
    WHERE key_id = NEW.key_id;
    RETURN NEW;
  END IF;

  _old_note := public.dues_payment_note(OLD.payment_date, OLD.amount, OLD.method_code);

  IF TG_OP = 'UPDATE' THEN
    _new_note := public.dues_payment_note(NEW.payment_date, NEW.amount, NEW.method_code);
    IF _new_note = _old_note THEN
      RETURN NEW;
    END IF;
    -- Only when the roster still shows this payment, and no identical payment remains.
    UPDATE public.roster_members rm
    SET udf1_text = _new_note
    WHERE rm.key_id = NEW.key_id
      AND rm.udf1_text = _old_note
      AND NOT EXISTS (
        SELECT 1 FROM public.dues_payments d
        WHERE d.key_id = NEW.key_id AND d.id <> NEW.id
          AND public.dues_payment_note(d.payment_date, d.amount, d.method_code) = _old_note
      );
    UPDATE public.dues_payments d
    SET previous_payment_note = _new_note
    WHERE d.key_id = NEW.key_id AND d.id <> NEW.id AND d.previous_payment_note = _old_note
      AND NOT EXISTS (
        SELECT 1 FROM public.dues_payments x
        WHERE x.key_id = NEW.key_id AND x.id <> NEW.id
          AND public.dues_payment_note(x.payment_date, x.amount, x.method_code) = _old_note
      );
    RETURN NEW;
  END IF;

  -- DELETE: put back what the roster showed before this payment.
  IF NOT EXISTS (
    SELECT 1 FROM public.dues_payments d
    WHERE d.key_id = OLD.key_id
      AND public.dues_payment_note(d.payment_date, d.amount, d.method_code) = _old_note
  ) THEN
    UPDATE public.roster_members rm
    SET udf1_text = OLD.previous_payment_note
    WHERE rm.key_id = OLD.key_id AND rm.udf1_text = _old_note;
    UPDATE public.dues_payments d
    SET previous_payment_note = OLD.previous_payment_note
    WHERE d.key_id = OLD.key_id AND d.previous_payment_note = _old_note;
  END IF;
  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION public.dues_payments_capture_previous_note() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dues_payments_sync_roster_note() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER dues_payments_capture_previous_note
  BEFORE INSERT ON public.dues_payments
  FOR EACH ROW EXECUTE FUNCTION public.dues_payments_capture_previous_note();

CREATE TRIGGER dues_payments_sync_roster_note
  AFTER INSERT OR DELETE OR UPDATE OF payment_date, amount, method_code ON public.dues_payments
  FOR EACH ROW EXECUTE FUNCTION public.dues_payments_sync_roster_note();
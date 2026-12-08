-- Enforce recorded pre-harvest intervals on both write paths.
BEGIN;
CREATE OR REPLACE FUNCTION olivia_private.guard_harvest_interval()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE harvest_day date; raw_day text; blocked boolean;
BEGIN
 IF TG_OP = 'UPDATE' THEN
   IF NEW.parcel_id IS NOT DISTINCT FROM OLD.parcel_id AND
      (CASE WHEN TG_TABLE_NAME = 'batches' THEN to_jsonb(NEW)->>'harvest_date' ELSE to_jsonb(NEW)->>'date' END)
      IS NOT DISTINCT FROM
      (CASE WHEN TG_TABLE_NAME = 'batches' THEN to_jsonb(OLD)->>'harvest_date' ELSE to_jsonb(OLD)->>'date' END)
      AND (to_jsonb(NEW)->>'harvested_at') IS NOT DISTINCT FROM (to_jsonb(OLD)->>'harvested_at') THEN
      RETURN NEW;
   END IF;
 END IF;
 raw_day := CASE WHEN TG_TABLE_NAME = 'batches' THEN to_jsonb(NEW)->>'harvest_date' ELSE to_jsonb(NEW)->>'date' END;
 IF NEW.parcel_id IS NULL OR btrim(NEW.parcel_id) = '' THEN
   RAISE EXCEPTION 'Harvest parcel is required' USING ERRCODE = '23514';
 END IF;
 IF raw_day IS NULL OR raw_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
   RAISE EXCEPTION 'Valid harvest date is required' USING ERRCODE = '23514';
 END IF;
 harvest_day := raw_day::date;
 IF TG_TABLE_NAME = 'harvest_records' AND to_jsonb(NEW)->>'harvested_at' IS NOT NULL THEN
   IF harvest_day <> ((to_jsonb(NEW)->>'harvested_at')::timestamptz AT TIME ZONE 'Europe/Madrid')::date THEN
     RAISE EXCEPTION 'Harvest date does not match actual harvest timestamp' USING ERRCODE = '23514';
   END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.parcel_id, 0));
 SELECT EXISTS (
   SELECT 1 FROM olivia.field_operations f
   WHERE f.parcel_id = NEW.parcel_id AND f.operation_type = 'phytosanitary'
     AND f.date::date <= harvest_day
     AND (f.safety_interval_days IS NULL OR harvest_day < f.date::date + f.safety_interval_days)
 ) INTO blocked;
 IF blocked THEN
   RAISE EXCEPTION 'Harvest blocked: active or unknown pre-harvest interval' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION olivia_private.lock_field_operation_parcel()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
BEGIN
 IF TG_OP = 'DELETE' THEN
   PERFORM pg_advisory_xact_lock(hashtextextended(OLD.parcel_id, 0));
   RETURN OLD;
 END IF;
 IF TG_OP = 'UPDATE' AND OLD.parcel_id IS DISTINCT FROM NEW.parcel_id THEN
   PERFORM pg_advisory_xact_lock(least(hashtextextended(OLD.parcel_id,0),hashtextextended(NEW.parcel_id,0)));
   PERFORM pg_advisory_xact_lock(greatest(hashtextextended(OLD.parcel_id,0),hashtextextended(NEW.parcel_id,0)));
 ELSE
   PERFORM pg_advisory_xact_lock(hashtextextended(NEW.parcel_id,0));
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS field_operation_parcel_lock ON olivia.field_operations;
CREATE TRIGGER field_operation_parcel_lock BEFORE INSERT OR UPDATE OR DELETE ON olivia.field_operations FOR EACH ROW EXECUTE FUNCTION olivia_private.lock_field_operation_parcel();
DROP TRIGGER IF EXISTS harvest_interval_guard ON olivia.harvest_records;
CREATE TRIGGER harvest_interval_guard BEFORE INSERT OR UPDATE OF parcel_id,date,harvested_at ON olivia.harvest_records FOR EACH ROW EXECUTE FUNCTION olivia_private.guard_harvest_interval();
DROP TRIGGER IF EXISTS batch_interval_guard ON olivia.batches;
CREATE TRIGGER batch_interval_guard BEFORE INSERT OR UPDATE OF parcel_id,harvest_date ON olivia.batches FOR EACH ROW EXECUTE FUNCTION olivia_private.guard_harvest_interval();
COMMIT;

-- Preserve the treatment evidence and detect historical conflicts.
BEGIN;
CREATE TABLE IF NOT EXISTS olivia.field_operation_audit (
 audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 operation_id text NOT NULL,
 action text NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor_id uuid,
 old_row jsonb,
 new_row jsonb
);
ALTER TABLE olivia.field_operation_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON olivia.field_operation_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON olivia.field_operation_audit TO authenticated;
DROP POLICY IF EXISTS field_audit_internal_read ON olivia.field_operation_audit;
CREATE POLICY field_audit_internal_read ON olivia.field_operation_audit FOR SELECT TO authenticated USING (olivia_private.is_internal_user());

CREATE OR REPLACE FUNCTION olivia_private.audit_field_operation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  INSERT INTO olivia.field_operation_audit(operation_id,action,actor_id,new_row)
  VALUES(NEW.id,TG_OP,auth.uid(),to_jsonb(NEW));
 ELSIF TG_OP = 'UPDATE' THEN
  INSERT INTO olivia.field_operation_audit(operation_id,action,actor_id,old_row,new_row)
  VALUES(NEW.id,TG_OP,auth.uid(),to_jsonb(OLD),to_jsonb(NEW));
 ELSE
  INSERT INTO olivia.field_operation_audit(operation_id,action,actor_id,old_row)
  VALUES(OLD.id,TG_OP,auth.uid(),to_jsonb(OLD));
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION olivia_private.audit_field_operation() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS field_operation_audit ON olivia.field_operations;
CREATE TRIGGER field_operation_audit AFTER INSERT OR UPDATE OR DELETE ON olivia.field_operations
FOR EACH ROW EXECUTE FUNCTION olivia_private.audit_field_operation();

-- No ordinary API deletion or editing until a controlled correction flow exists.
-- This deliberately retains incomplete records as safety evidence.
REVOKE UPDATE, DELETE ON olivia.field_operations FROM authenticated;
DROP POLICY IF EXISTS olivia_internal_all_field_operations ON olivia.field_operations;
CREATE POLICY field_operations_internal_read ON olivia.field_operations FOR SELECT TO authenticated USING (olivia_private.is_internal_user());
CREATE POLICY field_operations_internal_insert ON olivia.field_operations FOR INSERT TO authenticated WITH CHECK (olivia_private.is_internal_user());

-- Historical treatments must be recorded even if a harvest already occurred.
-- Surface such conflicts instead of rejecting evidence or silently rewriting harvests.
CREATE OR REPLACE VIEW olivia.field_harvest_conflicts WITH (security_invoker=true) AS
SELECT f.id AS operation_id, f.parcel_id, f.product_name, f.date AS treatment_date,
       f.safety_interval_days, 'harvest'::text AS record_type, h.id AS record_id, h.date::text AS harvest_date
FROM olivia.field_operations f JOIN olivia.harvest_records h ON h.parcel_id=f.parcel_id
WHERE f.operation_type='phytosanitary'
  AND CASE WHEN h.date::text ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
     h.date::date >= f.date::date AND (f.safety_interval_days IS NULL OR h.date::date < f.date::date+f.safety_interval_days)
  ELSE false END
UNION ALL
SELECT f.id, f.parcel_id, f.product_name, f.date, f.safety_interval_days, 'batch'::text, b.id, b.harvest_date::text
FROM olivia.field_operations f JOIN olivia.batches b ON b.parcel_id=f.parcel_id
WHERE f.operation_type='phytosanitary'
  AND CASE WHEN b.harvest_date::text ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
     b.harvest_date::date >= f.date::date AND (f.safety_interval_days IS NULL OR b.harvest_date::date < f.date::date+f.safety_interval_days)
  ELSE false END;
REVOKE ALL ON olivia.field_harvest_conflicts FROM PUBLIC, anon;
GRANT SELECT ON olivia.field_harvest_conflicts TO authenticated,service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';

-- Controlled corrections: preserve original evidence and never shorten a harvest hold.
BEGIN;
ALTER TABLE olivia.field_operation_audit ADD COLUMN IF NOT EXISTS correction_reason text;
CREATE OR REPLACE FUNCTION olivia_private.audit_field_operation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO olivia.field_operation_audit(operation_id,action,actor_id,new_row) VALUES(NEW.id,TG_OP,auth.uid(),to_jsonb(NEW));
 ELSIF TG_OP='UPDATE' THEN
  INSERT INTO olivia.field_operation_audit(operation_id,action,actor_id,old_row,new_row,correction_reason)
  VALUES(NEW.id,TG_OP,auth.uid(),to_jsonb(OLD),to_jsonb(NEW),nullif(current_setting('olivia.correction_reason',true),''));
 ELSE
  INSERT INTO olivia.field_operation_audit(operation_id,action,actor_id,old_row) VALUES(OLD.id,TG_OP,auth.uid(),to_jsonb(OLD));
 END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION olivia.correct_field_operation(p_id text,p_reason text,p_expected_updated_at timestamptz,p_justification text,p_applicator_name text,p_applicator_ropo text,p_equipment_roma text,p_interval integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old_record olivia.field_operations%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(olivia_private.is_internal_user(),false) THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
 END IF;
 IF p_reason IS NULL OR length(btrim(p_reason))<10 OR length(p_reason)>2000 THEN
  RAISE EXCEPTION 'Correction reason must contain 10-2000 characters' USING ERRCODE='22023';
 END IF;
 IF p_applicator_name IS NULL OR btrim(p_applicator_name)='' THEN
  RAISE EXCEPTION 'Applicator name is required' USING ERRCODE='22023';
 END IF;
 SELECT * INTO old_record FROM olivia.field_operations WHERE id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Record not found' USING ERRCODE='P0002'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(old_record.parcel_id,0));
 SELECT * INTO old_record FROM olivia.field_operations WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR old_record.updated_at IS DISTINCT FROM p_expected_updated_at THEN
  RAISE EXCEPTION 'Record changed; reload before correction' USING ERRCODE='40001';
 END IF;
 IF old_record.operation_type='phytosanitary' THEN
  IF (old_record.safety_interval_days IS NULL AND p_interval IS NOT NULL)
   OR (old_record.safety_interval_days IS NOT NULL AND p_interval IS NOT NULL AND p_interval<old_record.safety_interval_days)
   OR (p_interval IS NOT NULL AND p_interval<0) THEN
   RAISE EXCEPTION 'Reducing or resolving a harvest hold requires separate review' USING ERRCODE='23514';
  END IF;
 ELSE
  IF p_interval IS NOT NULL THEN RAISE EXCEPTION 'Interval applies only to plant protection' USING ERRCODE='22023'; END IF;
 END IF;
 PERFORM set_config('olivia.correction_reason',btrim(p_reason),true);
 UPDATE olivia.field_operations SET justification=nullif(btrim(p_justification),''),
 applicator_name=btrim(p_applicator_name),applicator_ropo=nullif(btrim(p_applicator_ropo),''),
 equipment_roma=nullif(btrim(p_equipment_roma),''),safety_interval_days=p_interval,updated_at=clock_timestamp()
 WHERE id=p_id;
 PERFORM set_config('olivia.correction_reason','',true);
END $$;
REVOKE ALL ON FUNCTION olivia.correct_field_operation(text,text,timestamptz,text,text,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION olivia.correct_field_operation(text,text,timestamptz,text,text,text,text,integer) TO authenticated;
COMMIT;
NOTIFY pgrst,'reload schema';

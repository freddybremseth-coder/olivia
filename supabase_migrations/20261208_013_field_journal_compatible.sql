-- Additive migration for the existing Olivia schema.
BEGIN;
ALTER TABLE olivia.equipment ADD COLUMN IF NOT EXISTS roma_number text, ADD COLUMN IF NOT EXISTS last_inspection date;
ALTER TABLE olivia.irrigation_events ADD COLUMN IF NOT EXISTS meter_reading numeric;
CREATE TABLE IF NOT EXISTS olivia.field_operations (
 id text primary key, group_id text not null,
 operation_type text not null check (operation_type in ('phytosanitary','fertilization')),
 date text not null check (date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and date = (date::date)::text),
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 crop text not null default 'Olivo', treated_area_m2 numeric not null check(treated_area_m2 >= 0),
 product_name text not null, registration_number text, active_substance text,
 dose numeric check(dose >= 0), dose_unit text, total_quantity numeric check(total_quantity >= 0),
 quantity_unit text, water_volume_l numeric check(water_volume_l >= 0),
 target text, justification text, advisor text, applicator_name text, applicator_ropo text,
 equipment_id text references olivia.equipment(id) on delete set null, equipment_roma text,
 safety_interval_days integer check(safety_interval_days >= 0),
 fertilizer_type text check(fertilizer_type in ('mineral','organic','organo-mineral')),
 n_pct numeric check(n_pct between 0 and 100), p2o5_pct numeric check(p2o5_pct between 0 and 100),
 k2o_pct numeric check(k2o_pct between 0 and 100), application_method text,
 efficacy text, notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
CREATE INDEX IF NOT EXISTS olivia_field_operations_parcel_date_idx ON olivia.field_operations(parcel_id,date DESC);
CREATE INDEX IF NOT EXISTS olivia_field_operations_group_idx ON olivia.field_operations(group_id);
ALTER TABLE olivia.field_operations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS olivia_internal_all_field_operations ON olivia.field_operations;
CREATE POLICY olivia_internal_all_field_operations ON olivia.field_operations FOR ALL TO authenticated USING (olivia_private.is_internal_user()) WITH CHECK (olivia_private.is_internal_user());
REVOKE ALL ON olivia.field_operations FROM PUBLIC, anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON olivia.field_operations TO authenticated,service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';

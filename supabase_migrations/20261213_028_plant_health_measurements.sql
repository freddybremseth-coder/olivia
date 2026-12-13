-- Additive structured measurements, preserving all prior observations and existing RLS.
alter table olivia.farm_observations
 add column if not exists plant_kind text,
 add column if not exists plant_count bigint,
 add column if not exists plant_sample bigint,
 add column if not exists plant_trap_id text,
 add column if not exists plant_monitoring_days numeric,
 add column if not exists plant_certainty text;
alter table olivia.farm_observations add constraint farm_observations_plant_measurement_check check (
 (plant_kind is null and plant_count is null and plant_sample is null and plant_trap_id is null and plant_monitoring_days is null and plant_certainty is null)
 or coalesce((
 parcel_id is not null and plant_count between 0 and 9007199254740991
 and plant_certainty in ('unverified','visual','confirmed')
 and (
 (plant_kind='fly' and title='Plantehelse · Olivenflue – fellefangst' and category='pest'
 and plant_sample is null and length(trim(plant_trap_id)) between 1 and 100 and plant_monitoring_days between 0.01 and 366)
 or (plant_kind='fruit' and title='Plantehelse · Olivenflue – fruktprøve' and category='pest'
 and plant_sample between 1 and 9007199254740991 and plant_count<=plant_sample and plant_trap_id is null and plant_monitoring_days is null)
 or (plant_kind='repilo' and title='Plantehelse · Repilo – bladprøve' and category='disease'
 and plant_sample between 1 and 9007199254740991 and plant_count<=plant_sample and plant_trap_id is null and plant_monitoring_days is null)
 )),false)
);
create index if not exists farm_observations_plant_series_idx
 on olivia.farm_observations(parcel_id,plant_kind,observed_at desc,id desc) where plant_kind is not null;

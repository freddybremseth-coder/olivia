-- Structured field counts; keep the existing internal RLS and journal.
alter table olivia.farm_observations
 add column if not exists bio_site text,
 add column if not exists bio_kind text,
 add column if not exists bio_count integer,
 add column if not exists bio_minutes integer,
 add column if not exists bio_area_cm2 integer,
 add column if not exists bio_depth_cm integer,
 add column if not exists bio_certainty text;
alter table olivia.farm_observations add constraint farm_observations_biodiversity_check check (
 (bio_site is null and bio_kind is null and bio_count is null and bio_minutes is null and bio_area_cm2 is null and bio_depth_cm is null and bio_certainty is null)
 or coalesce((
 title='Regenerativt · Biologisk mangfold' and category='soil' and parcel_id is not null
 and plant_kind is null and regen_protocol is null
 and bio_site=trim(bio_site) and length(bio_site) between 1 and 100
 and bio_count between 0 and 1000000 and bio_certainty in ('unverified','visual','confirmed')
 and (
 (bio_kind in ('flower_visits','beneficial_sightings') and bio_minutes between 1 and 240 and bio_area_cm2 is null and bio_depth_cm is null)
 or (bio_kind='earthworms' and bio_minutes is null and bio_area_cm2 between 1 and 100000 and bio_depth_cm between 1 and 100)
 )
 ),false)
);
create index if not exists farm_observations_bio_history_idx on olivia.farm_observations(parcel_id,bio_site,bio_kind,observed_at desc,id desc) where bio_kind is not null;

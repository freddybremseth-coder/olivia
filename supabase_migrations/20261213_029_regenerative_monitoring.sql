-- Add measurements to the existing internal-only farm observation journal.
alter table olivia.farm_observations
 add column if not exists regen_site text,
 add column if not exists regen_protocol text,
 add column if not exists regen_points integer,
 add column if not exists regen_cover_points integer,
 add column if not exists regen_erosion_points integer;
alter table olivia.farm_observations add constraint farm_observations_regen_measurement_check check (
 (regen_site is null and regen_protocol is null and regen_points is null and regen_cover_points is null and regen_erosion_points is null)
 or coalesce((
 title='Regenerativt · Fast feltkontroll' and category='soil' and parcel_id is not null and plant_kind is null
 and regen_site=trim(regen_site) and length(regen_site) between 1 and 100
 and regen_protocol='fixed_points_v1' and regen_points between 1 and 10000
 and (regen_cover_points is not null or regen_erosion_points is not null)
 and (regen_cover_points is null or regen_cover_points between 0 and regen_points)
 and (regen_erosion_points is null or regen_erosion_points between 0 and regen_points)
 ),false)
);
create index if not exists farm_observations_regen_history_idx on olivia.farm_observations(parcel_id,regen_site,observed_at desc,id desc) where regen_protocol='fixed_points_v1';

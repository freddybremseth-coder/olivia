-- Laboratory results: append-only to browser clients, independent of free-text field observations.
create table olivia.soil_lab_results (
 id uuid primary key,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 site text not null check(site=trim(site) and length(site) between 1 and 100),
 sample_ref text not null check(length(trim(sample_ref)) between 1 and 150),
 lab text not null check(length(trim(lab)) between 1 and 150),
 sampled_on date not null,
 reported_on date not null check(reported_on>=sampled_on),
 depth_from_cm numeric not null,
 depth_to_cm numeric not null,
 analyte text not null,
 method text not null check(length(trim(method)) between 1 and 200),
 unit text not null,
 qualifier text not null check(qualifier in ('exact','below','above')),
 value numeric not null check(value between 0 and 1000000000),
 notes text check(length(notes)<=4000),
 created_at timestamptz not null default now(),
 check(depth_from_cm>=0 and depth_to_cm>depth_from_cm and depth_to_cm<=1000),
 check (
  (analyte='ph' and unit='pH' and value<=14)
  or (analyte in ('organic_matter','organic_carbon','total_n') and unit='%' and value<=100)
  or (analyte in ('total_n','nitrate_n','phosphorus','potassium') and unit='mg/kg')
  or (analyte='ec' and unit in ('dS/m','mS/cm','uS/cm'))
 )
);
create index soil_lab_results_parcel_date_idx on olivia.soil_lab_results(parcel_id,sampled_on desc,id);
alter table olivia.soil_lab_results enable row level security;
revoke all on olivia.soil_lab_results from public,anon,authenticated;
grant select,insert on olivia.soil_lab_results to authenticated;
grant all on olivia.soil_lab_results to service_role;
create policy soil_lab_internal_read on olivia.soil_lab_results for select to authenticated using ((select olivia_private.is_internal_user()));
create policy soil_lab_internal_insert on olivia.soil_lab_results for insert to authenticated with check ((select olivia_private.is_internal_user()) and reported_on<=(now() at time zone 'Europe/Madrid')::date);

-- Handling of organic material and completed poultry rotations in existing farm_events.
-- Fertilizer application stays in field_operations; no second application ledger.
alter table olivia.farm_events
 add column if not exists circular_kind text,
 add column if not exists circular_material text,
 add column if not exists circular_kg numeric,
 add column if not exists circular_mass_basis text,
 add column if not exists circular_start date,
 add column if not exists circular_birds integer;
alter table olivia.farm_events add constraint farm_events_circular_check check (
 (circular_kind is null and circular_material is null and circular_kg is null and circular_mass_basis is null and circular_start is null and circular_birds is null)
 or coalesce((
 event_type='other' and event_status='completed' and verified and date_precision='exact'
 and scope='parcel' and occurred_on is not null and source_kind='regenerative_manual'
 and (
 (circular_kind in ('prunings_collected','compost_prepared','material_stored') and length(trim(circular_material)) between 1 and 150
 and ((circular_kg is null and circular_mass_basis is null) or (circular_kg between 0 and 100000000 and circular_mass_basis in ('measured','estimated')))
 and circular_start is null and circular_birds is null)
 or (circular_kind='poultry_rotation' and circular_material is null and circular_kg is null and circular_mass_basis is null
 and circular_start is not null and circular_start<=occurred_on and circular_birds between 1 and 100000)
 )
 ),false)
);
create index if not exists farm_events_circular_history_idx on olivia.farm_events(parcel_id,occurred_on desc,id desc) where circular_kind is not null;

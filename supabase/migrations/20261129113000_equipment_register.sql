create table olivia.equipment (
 id text primary key, name text not null check(length(trim(name))>0), equipment_type text not null,
 status text not null default 'active' check(status in ('active','service','broken','inactive')),
 condition text not null default 'good' check(condition in ('excellent','good','fair','poor')),
 tracking_unit text not null, current_value numeric not null default 0 check(current_value>=0 and current_value::text not in ('NaN','Infinity','-Infinity')),
 last_service_date date, next_service_date date, next_service_value numeric check(next_service_value>=0 and next_service_value::text not in ('NaN','Infinity','-Infinity')),
 purchase_date date, purchase_price numeric check(purchase_price>=0 and purchase_price::text not in ('NaN','Infinity','-Infinity')),
 estimated_value numeric check(estimated_value>=0 and estimated_value::text not in ('NaN','Infinity','-Infinity')),
 serial_number text, location text, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table olivia.equipment_service_logs (
 id text primary key, equipment_id text not null references olivia.equipment(id) on delete restrict,
 service_date date not null, service_type text not null,
 value_at_service numeric check(value_at_service>=0 and value_at_service::text not in ('NaN','Infinity','-Infinity')),
 cost numeric check(cost>=0 and cost::text not in ('NaN','Infinity','-Infinity')), supplier text, notes text, created_at timestamptz not null default now()
);
create index equipment_service_logs_equipment_idx on olivia.equipment_service_logs(equipment_id,service_date desc);
alter table olivia.equipment enable row level security;
alter table olivia.equipment_service_logs enable row level security;
revoke all on olivia.equipment,olivia.equipment_service_logs from public,anon,authenticated;
grant select,insert,update,delete on olivia.equipment,olivia.equipment_service_logs to authenticated;
grant all on olivia.equipment,olivia.equipment_service_logs to service_role;
create policy equipment_internal on olivia.equipment for all to authenticated using ((select olivia_private.is_internal_user())) with check ((select olivia_private.is_internal_user()));
create policy equipment_logs_internal on olivia.equipment_service_logs for all to authenticated using ((select olivia_private.is_internal_user())) with check ((select olivia_private.is_internal_user()));
create trigger equipment_set_updated_at before update on olivia.equipment for each row execute function olivia.set_updated_at();
notify pgrst,'reload schema';

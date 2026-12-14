-- ONE-TIME production data operation. Not a general schema migration.
-- Requires completed administrator byte-verified copy and the exact reviewed inventory.
-- Run in a single transaction, dry-run with ROLLBACK first.
-- No Storage mutations. Old public URLs remain available for rollback.
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table olivia.farm_media_evidence,olivia.pruning_history in share row exclusive mode;
create table olivia_private.legacy_media_reference_switch(
 old_url text primary key,
 source_path text not null unique,
 target_path text not null unique,
 new_ref text not null unique,
 media_id text not null unique,
 history_id text not null,
 history_index integer not null check(history_index>=0),
 bytes bigint not null check(bytes>0),
 source_updated_at timestamptz not null,
 target_created_at timestamptz not null,
 switched_at timestamptz not null default now(),
 unique(history_id,history_index)
);
alter table olivia_private.legacy_media_reference_switch enable row level security;
revoke all on olivia_private.legacy_media_reference_switch from public,anon,authenticated;
do $guard$
begin
 if (select count(*) from storage.objects where bucket_id='olivia-field-observations')<>15 then raise exception 'Legacy object count changed';end if;
 if (select count(*) from olivia.farm_media_evidence where media_url like '%/olivia-field-observations/%')<>15 then raise exception 'Media evidence count changed';end if;
 if (select count(*) from olivia.pruning_history cross join lateral jsonb_array_elements_text(case when jsonb_typeof(images)='array' then images else '[]'::jsonb end) x where x like '%/olivia-field-observations/%')<>15 then raise exception 'History image count changed';end if;
 if exists(select 1 from olivia.pruning_history where after_images::text like '%/olivia-field-observations/%' or (to_jsonb(pruning_history)-'images'-'after_images')::text like '%/olivia-field-observations/%') then raise exception 'Unexpected history references';end if;
 if exists(select 1 from olivia.farm_media_evidence where (to_jsonb(farm_media_evidence)-'media_url')::text like '%/olivia-field-observations/%') then raise exception 'Unexpected media evidence references';end if;
 if exists(select 1 from olivia.farm_observations t where to_jsonb(t)::text like '%/olivia-field-observations/%') or exists(select 1 from olivia.olive_variety_references t where to_jsonb(t)::text like '%/olivia-field-observations/%') or exists(select 1 from olivia.commerce_products t where to_jsonb(t)::text like '%/olivia-field-observations/%') then raise exception 'Unexpected farm references';end if;
 if exists(select 1 from public.website_posts t where to_jsonb(t)::text like '%/olivia-field-observations/%') or exists(select 1 from public.donaanna_products t where to_jsonb(t)::text like '%/olivia-field-observations/%') or exists(select 1 from public.content_publication_media t where to_jsonb(t)::text like '%/olivia-field-observations/%') or exists(select 1 from public.media_assets t where to_jsonb(t)::text like '%/olivia-field-observations/%') then raise exception 'Public publishing references require review';end if;
end $guard$;
with originals as (
 select name,metadata,updated_at,
 'https://ereapsfcsqtdmzosgnnn.supabase.co/storage/v1/object/public/olivia-field-observations/'||name as old_url,
 encode(sha256(convert_to('["legacy-copy-v1","olivia-field-observations",'||to_json(name)::text||']','UTF8')),'hex') as scope
 from storage.objects where bucket_id='olivia-field-observations' and name ~ '^agent-evidence/[A-Za-z0-9._/-]+$'
), history as (
 select h.id,x.url,(x.ord-1)::integer as idx from olivia.pruning_history h cross join lateral jsonb_array_elements_text(case when jsonb_typeof(h.images)='array' then h.images else '[]'::jsonb end) with ordinality as x(url,ord)
)
insert into olivia_private.legacy_media_reference_switch(old_url,source_path,target_path,new_ref,media_id,history_id,history_index,bytes,source_updated_at,target_created_at)
select o.old_url,o.name,t.name,'olivia-private-media:v1/'||t.name,m.id,h.id,h.idx,(o.metadata->>'size')::bigint,o.updated_at,t.created_at
from originals o
join storage.objects t on t.bucket_id='olivia-private-field-media' and t.name ~ ('^offline-v1/'||o.scope||'/01-[a-f0-9]{64}\.jpg$')
join olivia.farm_media_evidence m on m.media_url=o.old_url
join history h on h.url=o.old_url
where o.metadata->>'size' ~ '^[0-9]+$' and o.metadata->>'size'=t.metadata->>'size'
and o.metadata->>'mimetype'='image/jpeg' and t.metadata->>'mimetype'='image/jpeg' and o.updated_at<=t.created_at;
do $switch$
declare n integer;
begin
 if (select count(*) from olivia_private.legacy_media_reference_switch)<>15 then raise exception 'Expected 15 exact mapped copies';end if;
 update olivia.farm_media_evidence m set media_url=a.new_ref from olivia_private.legacy_media_reference_switch a where m.id=a.media_id and m.media_url=a.old_url;
 get diagnostics n=row_count;if n<>15 then raise exception 'Media evidence compare-and-swap failed';end if;
 -- Preserve order, non-migrated entries and all other history columns.
 update olivia.pruning_history h set images=(
  select jsonb_agg(case when a.new_ref is null then x.value else to_jsonb(a.new_ref) end order by x.ord)
  from jsonb_array_elements(h.images) with ordinality x(value,ord)
  left join olivia_private.legacy_media_reference_switch a on a.history_id=h.id and a.history_index=x.ord-1 and x.value=to_jsonb(a.old_url)
 ) where exists(select 1 from olivia_private.legacy_media_reference_switch a where a.history_id=h.id);
 if (select count(*) from olivia_private.legacy_media_reference_switch a join olivia.farm_media_evidence m on m.id=a.media_id and m.media_url=a.new_ref join olivia.pruning_history h on h.id=a.history_id and h.images->>a.history_index=a.new_ref)<>15 then raise exception 'Reference readback failed';end if;
 if exists(select 1 from olivia.farm_media_evidence where media_url like '%/olivia-field-observations/%') or exists(select 1 from olivia.pruning_history where images::text like '%/olivia-field-observations/%') then raise exception 'Legacy references remain';end if;
end $switch$;
select count(*) as mapped_images,count(*)*2 as switched_references from olivia_private.legacy_media_reference_switch;

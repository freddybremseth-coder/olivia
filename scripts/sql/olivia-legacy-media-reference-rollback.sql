-- ONE-TIME rollback of the exact reviewed reference switch. Run in one transaction.
-- Requires original public URLs to still work. Refuses changed references or missing originals.
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table olivia.farm_media_evidence,olivia.pruning_history in share row exclusive mode;
do $undo$
declare n integer;
begin
 if not exists(select 1 from storage.buckets where id='olivia-field-observations' and public=true) then raise exception 'Original public URLs are no longer available';end if;
 if (select count(*) from olivia_private.legacy_media_reference_switch)<>15 then raise exception 'Incomplete rollback mapping';end if;
 if (select count(*) from olivia_private.legacy_media_reference_switch a join storage.objects o on o.bucket_id='olivia-field-observations' and o.name=a.source_path and o.updated_at=a.source_updated_at and o.metadata->>'size'=a.bytes::text join olivia.farm_media_evidence m on m.id=a.media_id and m.media_url=a.new_ref join olivia.pruning_history h on h.id=a.history_id and h.images->>a.history_index=a.new_ref)<>15 then raise exception 'Originals or references changed; manual review required';end if;
 update olivia.farm_media_evidence m set media_url=a.old_url from olivia_private.legacy_media_reference_switch a where m.id=a.media_id and m.media_url=a.new_ref;
 get diagnostics n=row_count;if n<>15 then raise exception 'Rollback media compare-and-swap failed';end if;
 update olivia.pruning_history h set images=(
  select jsonb_agg(case when a.old_url is null then x.value else to_jsonb(a.old_url) end order by x.ord)
  from jsonb_array_elements(h.images) with ordinality x(value,ord)
  left join olivia_private.legacy_media_reference_switch a on a.history_id=h.id and a.history_index=x.ord-1 and x.value=to_jsonb(a.new_ref)
 ) where exists(select 1 from olivia_private.legacy_media_reference_switch a where a.history_id=h.id);
 if (select count(*) from olivia_private.legacy_media_reference_switch a join olivia.farm_media_evidence m on m.id=a.media_id and m.media_url=a.old_url join olivia.pruning_history h on h.id=a.history_id and h.images->>a.history_index=a.old_url)<>15 then raise exception 'Rollback readback failed';end if;
end $undo$;
-- Keep the restricted mapping and record that the switch was reversed.
alter table olivia_private.legacy_media_reference_switch add column reverted_at timestamptz;
update olivia_private.legacy_media_reference_switch set reverted_at=now();
select count(*) as reverted_images,count(*)*2 as restored_references from olivia_private.legacy_media_reference_switch where reverted_at is not null;

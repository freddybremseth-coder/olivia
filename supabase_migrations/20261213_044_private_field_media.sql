-- Additive private media foundation. Does not move, delete or alter legacy media.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('olivia-private-field-media','olivia-private-field-media',false,10485760,array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;
do $$
begin
 if not exists(select 1 from storage.buckets where id='olivia-private-field-media' and public=false and file_size_limit=10485760 and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/heic','image/heif']::text[] and cardinality(allowed_mime_types)=5) then
  raise exception 'Unexpected private field media bucket configuration';
 end if;
end $$;
create policy olivia_private_field_media_read on storage.objects for select to authenticated
using (bucket_id='olivia-private-field-media' and (select olivia_private.is_internal_user()));
create policy olivia_private_field_media_insert on storage.objects for insert to authenticated
with check (bucket_id='olivia-private-field-media' and (select olivia_private.is_internal_user())
 and name ~ '^offline-v1/[a-f0-9]{64}/0[1-8]-[a-f0-9]{64}\.(jpg|png|webp|heic|heif)$');
-- Restrictive guards apply only to this bucket, even if future permissive policies overlap.
create policy olivia_private_field_media_guard on storage.objects as restrictive for all to authenticated
using (bucket_id<>'olivia-private-field-media' or (select olivia_private.is_internal_user()))
with check (bucket_id<>'olivia-private-field-media' or ((select olivia_private.is_internal_user())
 and name ~ '^offline-v1/[a-f0-9]{64}/0[1-8]-[a-f0-9]{64}\.(jpg|png|webp|heic|heif)$'));
create policy olivia_private_field_media_anon_guard on storage.objects as restrictive for all to anon
using (bucket_id<>'olivia-private-field-media') with check (bucket_id<>'olivia-private-field-media');
create policy olivia_private_field_media_no_update on storage.objects as restrictive for update to anon,authenticated
using (bucket_id<>'olivia-private-field-media') with check (bucket_id<>'olivia-private-field-media');
create policy olivia_private_field_media_no_delete on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id<>'olivia-private-field-media');

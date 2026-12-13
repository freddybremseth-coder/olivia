-- Allow the authenticated super-admin to inventory/read legacy internal images for copy-only migration.
-- Public bucket visibility and existing write policies are deliberately unchanged.
create policy olivia_legacy_field_media_admin_read
on storage.objects for select to authenticated
using (bucket_id='olivia-field-observations' and (select olivia_private.is_olivia_admin()));

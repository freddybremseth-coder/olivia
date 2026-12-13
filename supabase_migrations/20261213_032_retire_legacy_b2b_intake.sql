-- Retire only the superseded direct browser intake.
-- Current public inquiry uses api/public-inquiry.ts and guarded SMTP delivery.
-- Preserve historic rows, RLS, administrator read/update policies and service access.
drop policy if exists olivia_public_b2b_request_insert on olivia.b2b_tasting_requests;
revoke insert on table olivia.b2b_tasting_requests from public, anon, authenticated;
do $$
begin
 if has_table_privilege('anon','olivia.b2b_tasting_requests','INSERT')
 or has_table_privilege('authenticated','olivia.b2b_tasting_requests','INSERT')
 or has_any_column_privilege('anon','olivia.b2b_tasting_requests','INSERT')
 or has_any_column_privilege('authenticated','olivia.b2b_tasting_requests','INSERT')
 then raise exception 'Legacy browser insert privileges remain'; end if;
 if not has_table_privilege('service_role','olivia.b2b_tasting_requests','INSERT')
 or not has_table_privilege('authenticated','olivia.b2b_tasting_requests','SELECT')
 then raise exception 'Existing trusted access changed unexpectedly'; end if;
end $$;

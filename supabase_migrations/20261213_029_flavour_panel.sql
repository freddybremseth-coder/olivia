begin;
create or replace function olivia.flavour_panel_totals()
returns table(flavour text, votes bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not olivia_private.is_internal_user() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return query
    select f.name, coalesce(sum(v.responses),0)::bigint
    from (values ('sitron'),('rosmarin'),('hvitlok'),('chili')) f(name)
    left join public.donaanna_flavour_votes v on v.flavour=f.name
    group by f.name;
end;
$$;
revoke all on function olivia.flavour_panel_totals() from public, anon, authenticated;
grant execute on function olivia.flavour_panel_totals() to authenticated;
notify pgrst, 'reload schema';
commit;

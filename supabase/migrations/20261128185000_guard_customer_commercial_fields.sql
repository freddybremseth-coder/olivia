-- Non-staff customers can edit contact details, not their commercial privileges.
create or replace function olivia_private.guard_customer_commercial_fields()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if current_user <> 'authenticated' or olivia_private.is_internal_user() then return new; end if;
  if tg_op='INSERT' then
    if new.profile_id is distinct from auth.uid() or new.id is distinct from ('cust-'||auth.uid()::text)
       or new.customer_type is distinct from 'b2b_customer' or new.price_tier is distinct from 'b2b'
       or new.status is distinct from 'active' or new.payment_terms is distinct from 'card'
       or new.payment_terms_days is not null or new.notes is not null or new.metadata is distinct from '{}'::jsonb then
      raise exception 'Commercial customer settings must be assigned by Doña Anna' using errcode='42501';
    end if;
    if exists(select 1 from olivia.commerce_customers c where c.profile_id=new.profile_id and c.id<>new.id) then
      raise exception 'An existing customer profile must be used' using errcode='42501';
    end if;
  else
    if (new.id,new.profile_id,new.customer_type,new.price_tier,new.status,new.payment_terms,new.payment_terms_days,new.notes,new.metadata,new.created_at)
       is distinct from
       (old.id,old.profile_id,old.customer_type,old.price_tier,old.status,old.payment_terms,old.payment_terms_days,old.notes,old.metadata,old.created_at) then
      raise exception 'Commercial customer settings must be assigned by Doña Anna' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function olivia_private.guard_customer_commercial_fields() from public,anon;
grant execute on function olivia_private.guard_customer_commercial_fields() to authenticated;
create trigger guard_customer_commercial_fields before insert or update on olivia.commerce_customers
for each row execute function olivia_private.guard_customer_commercial_fields();

-- Close legacy customer writes now that the atomic checkout is deployed.
-- Internal staff retain their existing ALL policies; anonymous quote policy is untouched.
alter policy olivia_orders_owner_insert on olivia.commerce_orders with check (false);
alter policy olivia_order_items_owner_insert on olivia.commerce_order_items with check (false);

-- Match complete payment statuses, not substrings: unpaid and ubetalt are not paid.
-- Preserve the existing reconciliation logic and shared income ID.
do $migration$
declare
  fn regprocedure;
  original text;
  patched text;
begin
  foreach fn in array array['olivia.sync_paid_order_to_farm_income()'::regprocedure,'olivia.sync_paid_invoice_to_farm_income()'::regprocedure]
  loop
    original:=pg_get_functiondef(fn);
    patched:=replace(original, 'lower(coalesce(new.payment_status,'''')) like ''%betalt%''', 'lower(trim(coalesce(new.payment_status,''''))) = ''betalt''');
    patched:=replace(patched, 'lower(coalesce(new.payment_status,'''')) like ''%paid%''', 'lower(trim(coalesce(new.payment_status,''''))) = ''paid''');
    patched:=replace(patched, 'lower(coalesce(new.status,'''')) like ''%betalt%''', 'lower(trim(coalesce(new.status,''''))) = ''betalt''');
    patched:=replace(patched, 'lower(coalesce(new.status,'''')) like ''%paid%''', 'lower(trim(coalesce(new.status,''''))) = ''paid''');
    if patched=original or position('like ''%paid%''' in patched)>0 or position('like ''%betalt%''' in patched)>0 then
      raise exception 'Unexpected payment trigger definition: %',fn;
    end if;
    if fn='olivia.sync_paid_order_to_farm_income()'::regprocedure then
      if position('and lower(coalesce(new.status,'''')) <> ''test''' in patched)=0 then raise exception 'Unexpected order status predicate'; end if;
      patched:=replace(patched,'and lower(coalesce(new.status,'''')) <> ''test''','and new.order_type = ''order'' and lower(trim(coalesce(new.status,''''))) not in (''test'',''draft'',''utkast'',''quote'',''tilbud'',''new'',''cancelled'',''canceled'',''kansellert'',''annullert'',''void'',''voided'',''refunded'',''refundert'')');
    end if;
    execute patched;
  end loop;
end
$migration$;

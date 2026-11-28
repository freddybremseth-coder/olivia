-- Keep product-level reservation and stock movements consistent with the order.
create or replace function olivia.reserve_order_item_inventory()
returns trigger language plpgsql security definer set search_path='olivia','public' as $$
declare o olivia.commerce_orders%rowtype; p olivia.commerce_products%rowtype;
begin
  if new.product_id is null or coalesce(new.quantity,0)<=0 then return new; end if;
  select * into o from olivia.commerce_orders where id=new.order_id for update;
  if not found or o.order_type is distinct from 'order' or lower(trim(o.status)) in ('test','draft','utkast','quote','tilbud','new','cancelled','canceled','kansellert','annullert','void','voided','refunded','refundert') then return new; end if;
  if lower(trim(o.status)) in ('sendt','shipped','levert','delivered') then raise exception 'Kan ikke legge varelinjer til sendt ordre'; end if;
  if new.quantity<>trunc(new.quantity) then raise exception 'Antall må være heltall'; end if;
  select * into p from olivia.commerce_products where id=new.product_id for update;
  if not found or not p.inventory_verified or p.stock_quantity-p.reserved_quantity<new.quantity then raise exception 'Utilstrekkelig bekreftet lager'; end if;
  insert into olivia.inventory_movements(id,product_id,lot_id,order_id,order_item_id,movement_type,reserved_delta,source,event_key,verified,notes)
  values('reserve-'||new.id,new.product_id,new.lot_id,new.order_id,new.id,'reservation',new.quantity,'commerce_order','reserve:'||new.id,true,'Automatisk reservert ved mottatt/bekreftet ordre.')
  on conflict(event_key) do nothing;
  return new;
end $$;

create or replace function olivia.sync_order_inventory_status()
returns trigger language plpgsql security definer set search_path='olivia','public' as $$
declare item record; next_status text; prev_status text; outstanding numeric; shipped boolean; p olivia.commerce_products%rowtype; inactive_statuses text[]:=array['test','draft','utkast','quote','tilbud','new','cancelled','canceled','kansellert','annullert','void','voided','refunded','refundert']; shipped_statuses text[]:=array['sendt','shipped','levert','delivered'];
begin
  next_status:=lower(trim(coalesce(new.status,'')));prev_status:=lower(trim(coalesce(old.status,'')));
  if next_status=prev_status and new.order_type is not distinct from old.order_type then return new; end if;
  if old.order_type='order' and new.order_type is distinct from old.order_type and exists(select 1 from olivia.inventory_movements where order_id=new.id and movement_type in ('reservation','sale','release')) then raise exception 'Ordretype kan ikke endres etter lagerbevegelse'; end if;
  if new.order_type is distinct from 'order' then return new; end if;
  if next_status=any(shipped_statuses) and not exists(select 1 from olivia.commerce_order_items where order_id=new.id and product_id is not null) then raise exception 'Ordren har ingen varelinjer'; end if;
  for item in select * from olivia.commerce_order_items where order_id=new.id and product_id is not null order by product_id,id
  loop
    select * into p from olivia.commerce_products where id=item.product_id for update;
    if not found then raise exception 'Produkt mangler'; end if;
    select coalesce(sum(reserved_delta),0),coalesce(bool_or(movement_type='sale'),false) into outstanding,shipped from olivia.inventory_movements where order_item_id=item.id;
    if shipped then
      if next_status=any(shipped_statuses) then continue; end if;
      raise exception 'Sendt ordre må håndteres med dokumentert retur eller korrigering, ikke statusendring';
    end if;
    if outstanding<0 then raise exception 'Negativ reservasjon må avstemmes før statusendring'; end if;
    if next_status=any(shipped_statuses) then
      if item.lot_id is null or outstanding<>item.quantity or item.quantity<=0 or p.stock_quantity<item.quantity then raise exception 'Sending krever tildelt lot, full reservasjon og lager'; end if;
      if not exists(select 1 from olivia.product_lots l where l.id=item.lot_id and l.product_id=item.product_id and l.status='active') then raise exception 'Aktiv produktlot kreves'; end if;
      if (select coalesce(sum(on_hand_delta),0) from olivia.inventory_movements where lot_id=item.lot_id)<item.quantity then raise exception 'Utilstrekkelig lotbeholdning'; end if;
      insert into olivia.inventory_movements(id,product_id,lot_id,order_id,order_item_id,movement_type,on_hand_delta,reserved_delta,source,event_key,verified,notes)
      values('ship-'||item.id,item.product_id,item.lot_id,new.id,item.id,'sale',-item.quantity,-outstanding,'commerce_order','ship:'||item.id,true,'Automatisk lageruttak ved sendt/levert ordre.');
    elsif next_status=any(inactive_statuses) then
      if outstanding>0 then
        insert into olivia.inventory_movements(id,product_id,lot_id,order_id,order_item_id,movement_type,reserved_delta,source,event_key,verified,notes)
        values('release-'||item.id,item.product_id,item.lot_id,new.id,item.id,'release',-outstanding,'commerce_order','release:'||item.id,true,'Frigitt faktisk gjenværende reservasjon.');
      end if;
    elsif prev_status=any(inactive_statuses) or old.order_type is distinct from 'order' then
      if outstanding>0 then raise exception 'Eksisterende reservasjon må avstemmes'; end if;
      if exists(select 1 from olivia.inventory_movements where order_item_id=item.id and movement_type in ('reservation','release')) then raise exception 'Frigitt ordre kan ikke gjenåpnes; opprett ny ordre'; end if;
      if item.quantity<=0 or item.quantity<>trunc(item.quantity) or not p.inventory_verified or p.stock_quantity-p.reserved_quantity<item.quantity then raise exception 'Utilstrekkelig bekreftet lager'; end if;
      insert into olivia.inventory_movements(id,product_id,lot_id,order_id,order_item_id,movement_type,reserved_delta,source,event_key,verified,notes)
      values('reserve-'||item.id,item.product_id,item.lot_id,new.id,item.id,'reservation',item.quantity,'commerce_order','reserve:'||item.id,true,'Automatisk reservert når ordre ble aktiv.');
    end if;
  end loop;
  return new;
end $$;

drop trigger trg_sync_order_inventory_status on olivia.commerce_orders;
create trigger trg_sync_order_inventory_status after update of status,order_type on olivia.commerce_orders for each row execute function olivia.sync_order_inventory_status();

-- Lock product before aggregating, not only after aggregation.
create or replace function olivia.refresh_product_inventory_balance(p_product_id text)
returns void language plpgsql security definer set search_path='olivia','public' as $$
declare hand numeric; reserved numeric;
begin
  perform 1 from olivia.commerce_products where id=p_product_id for update;
  if not found then return; end if;
  select coalesce(sum(on_hand_delta),0),coalesce(sum(reserved_delta),0) into hand,reserved from olivia.inventory_movements where product_id=p_product_id;
  update olivia.commerce_products set stock_quantity=hand,stock=greatest(floor(hand),0)::integer,reserved_quantity=greatest(reserved,0),updated_at=now() where id=p_product_id;
end $$;

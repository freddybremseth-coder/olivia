-- Atomic customer checkout. Existing public quote route and internal admin are unchanged.
create or replace function olivia.place_b2b_order_atomic(p_customer_id text,p_product_id text,p_quantity integer,p_notes text,p_request_id uuid,p_expected_total numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 c olivia.commerce_customers%rowtype;
 p olivia.commerce_products%rowtype;
 o olivia.commerce_orders%rowtype;
 i olivia.commerce_order_items%rowtype;
 oid text;
 base numeric;
 net_unit numeric;
 gross_unit numeric;
 net_total numeric;
 gross_total numeric;
 tax numeric;
begin
 if auth.uid() is null or p_request_id is null then raise exception 'Innlogging og bestillingsreferanse kreves'; end if;
 if p_quantity is null or p_quantity<=0 then raise exception 'Antall må være et positivt heltall'; end if;
 select * into c from olivia.commerce_customers where id=p_customer_id and profile_id=auth.uid() for update;
 if not found or c.status<>'active' then raise exception 'Aktiv kundekonto kreves'; end if;
 oid:='order-'||p_request_id::text;
 select * into o from olivia.commerce_orders where id=oid;
 if found then
   if o.customer_id is distinct from c.id then raise exception 'Ugyldig bestillingsreferanse'; end if;
   select * into i from olivia.commerce_order_items where order_id=oid and product_id=p_product_id and quantity=p_quantity;
   if not found then raise exception 'Bestillingsreferansen er allerede brukt'; end if;
   return to_jsonb(o)||jsonb_build_object('commerce_order_items',jsonb_build_array(to_jsonb(i)));
 end if;
 select * into p from olivia.commerce_products where id=p_product_id and active and lower(status) not in ('draft','archived','arkivert','utkast') for update;
 if not found then raise exception 'Produktet er ikke tilgjengelig'; end if;
 if not p.inventory_verified or p.stock_quantity-p.reserved_quantity<p_quantity then raise exception 'Utilstrekkelig bekreftet lager'; end if;
 if not p.vat_configured or p.price_basis is null or p.price_basis not in ('gross','net') or p.vat_rate<0 or p.vat_rate>100 then raise exception 'IVA og prisgrunnlag må bekreftes'; end if;
 base:=case when c.price_tier='b2b' then p.price_b2b else p.price_retail end;
 if base is null or base<=0 or base::text in ('NaN','Infinity','-Infinity') then raise exception 'Produktpris er ikke satt'; end if;
 net_unit:=case when p.price_basis='gross' then base/(1+p.vat_rate/100) else base end;
 gross_unit:=case when p.price_basis='gross' then base else base*(1+p.vat_rate/100) end;
 net_total:=round(net_unit*p_quantity,2);
 gross_total:=round(gross_unit*p_quantity,2);
 tax:=gross_total-net_total;
 if p_expected_total is null or p_expected_total<>gross_total then raise exception 'Prisen har endret seg. Oppdater produktlisten før ny bestilling'; end if;
 insert into olivia.commerce_orders(id,order_number,customer_id,customer_name,order_type,status,payment_status,subtotal,tax_amount,shipping_cost,discount_amount,total_amount,currency,shipping_address,billing_address,notes)
 values(oid,'DA-'||to_char(now(),'YYYY')||'-'||replace(p_request_id::text,'-',''),c.id,coalesce(nullif(c.company,''),c.contact_name),'order','Mottatt','Avventer',net_total,tax,0,0,gross_total,'EUR',c.shipping_address,c.billing_address,left(p_notes,4000))
 returning * into o;
 insert into olivia.commerce_order_items(id,order_id,product_id,name,product_name,sku,quantity,unit_price,net_unit_price,gross_unit_price,tax_rate,tax_amount,price_basis,total_price,line_total)
 values('item-'||p_request_id::text,oid,p.id,p.name,p.name,p.sku,p_quantity,round(gross_unit,2),round(net_unit,4),round(gross_unit,4),p.vat_rate,tax,p.price_basis,gross_total,gross_total)
 returning * into i;
 return to_jsonb(o)||jsonb_build_object('commerce_order_items',jsonb_build_array(to_jsonb(i)));
end;
$$;
revoke all on function olivia.place_b2b_order_atomic(text,text,integer,text,uuid,numeric) from public,anon;
grant execute on function olivia.place_b2b_order_atomic(text,text,integer,text,uuid,numeric) to authenticated;

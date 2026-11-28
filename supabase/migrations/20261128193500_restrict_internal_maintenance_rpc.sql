-- These maintenance helpers are called by postgres-owned SECURITY DEFINER
-- triggers. They are not public/client RPC entry points.
revoke execute on function olivia.refresh_harvest_plan_actual_kg(text) from public,anon,authenticated;
revoke execute on function olivia.refresh_product_inventory_balance(text) from public,anon,authenticated;
-- Internal operations have their own role checks; deny anonymous invocation as defense in depth.
revoke execute on function olivia.answer_farm_question(text,text,jsonb) from public,anon;
revoke execute on function olivia.verify_farm_document(text) from public,anon;
grant execute on function olivia.answer_farm_question(text,text,jsonb) to authenticated;
grant execute on function olivia.verify_farm_document(text) to authenticated;

-- Guard actual commerce dispatch and delivery transitions, not draft orders.
BEGIN;
CREATE OR REPLACE FUNCTION olivia_private.guard_conflicted_dispatch()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target_order text;
BEGIN
 IF TG_TABLE_NAME='commerce_orders' THEN target_order:=NEW.id;
 ELSE target_order:=NEW.order_id; END IF;
 IF lower(coalesce(NEW.status,'')) NOT IN ('sendt','levert','shipped','delivered') AND NEW.shipped_at IS NULL AND NEW.delivered_at IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.shipped_at IS NOT DISTINCT FROM OLD.shipped_at AND NEW.delivered_at IS NOT DISTINCT FROM OLD.delivered_at THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS (SELECT 1 FROM olivia.field_conflicted_commerce_orders c WHERE c.order_id=target_order) THEN
  RAISE EXCEPTION 'Dispatch blocked: unresolved recorded pre-harvest interval conflict' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION olivia_private.guard_conflicted_dispatch() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS field_conflict_dispatch_guard ON olivia.commerce_orders;
CREATE TRIGGER field_conflict_dispatch_guard BEFORE INSERT OR UPDATE OF status,shipped_at,delivered_at ON olivia.commerce_orders
FOR EACH ROW EXECUTE FUNCTION olivia_private.guard_conflicted_dispatch();
DROP TRIGGER IF EXISTS field_conflict_dispatch_guard ON olivia.commerce_shipments;
CREATE TRIGGER field_conflict_dispatch_guard BEFORE INSERT OR UPDATE OF status,shipped_at,delivered_at ON olivia.commerce_shipments
FOR EACH ROW EXECUTE FUNCTION olivia_private.guard_conflicted_dispatch();
COMMIT;

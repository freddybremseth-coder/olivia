-- Read-only traceability of known field safety conflicts through commercial lots.
BEGIN;
CREATE OR REPLACE VIEW olivia.field_conflicted_product_lots WITH (security_invoker=true) AS
SELECT DISTINCT s.lot_id,l.lot_code,l.product_id,s.batch_id,c.operation_id,c.parcel_id,c.treatment_date,c.harvest_date
FROM olivia.product_lot_sources s
JOIN olivia.product_lots l ON l.id=s.lot_id
JOIN olivia.field_harvest_conflicts c ON c.record_type='batch' AND c.record_id=s.batch_id
UNION
SELECT DISTINCT s.lot_id,l.lot_code,l.product_id,s.batch_id,c.operation_id,c.parcel_id,c.treatment_date,c.harvest_date
FROM olivia.product_lot_sources s
JOIN olivia.product_lots l ON l.id=s.lot_id
JOIN olivia.harvest_records h ON h.batch_id=s.batch_id
JOIN olivia.field_harvest_conflicts c ON c.record_type='harvest' AND c.record_id=h.id;
REVOKE ALL ON olivia.field_conflicted_product_lots FROM PUBLIC,anon;
GRANT SELECT ON olivia.field_conflicted_product_lots TO authenticated,service_role;
CREATE OR REPLACE VIEW olivia.field_conflicted_commerce_orders WITH (security_invoker=true) AS
SELECT DISTINCT i.order_id,i.id AS order_item_id,i.lot_id,c.batch_id,c.operation_id
FROM olivia.commerce_order_items i JOIN olivia.field_conflicted_product_lots c ON c.lot_id=i.lot_id
UNION
SELECT DISTINCT i.order_id,i.id,i.lot_id,i.batch_id,c.operation_id
FROM olivia.commerce_order_items i JOIN olivia.field_harvest_conflicts c ON c.record_type='batch' AND c.record_id=i.batch_id
UNION
SELECT DISTINCT i.order_id,i.id,i.lot_id,i.batch_id,c.operation_id
FROM olivia.commerce_order_items i JOIN olivia.harvest_records h ON h.batch_id=i.batch_id
JOIN olivia.field_harvest_conflicts c ON c.record_type='harvest' AND c.record_id=h.id;
REVOKE ALL ON olivia.field_conflicted_commerce_orders FROM PUBLIC,anon;
GRANT SELECT ON olivia.field_conflicted_commerce_orders TO authenticated,service_role;
COMMIT;
NOTIFY pgrst,'reload schema';

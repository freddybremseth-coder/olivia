import { isSupabaseConfigured, supabase } from './supabaseClient';

export type AgingBucket = {
  id: 'not_due'|'1_30'|'31_60'|'61_90'|'90_plus';
  label: string;
  amount: number;
  invoices: number;
};

export type CommercialMarginRow = {
  orderId: string;
  orderNumber: string;
  customerName: string;
  orderedAt?: string;
  netRevenue?: number;
  documentedCost?: number;
  grossMargin?: number;
  grossMarginPct?: number;
  costComplete: boolean;
  missingCostProducts: string[];
};

export type CommercialFinanceSnapshot = {
  openReceivables: number;
  overdueReceivables: number;
  paidInvoices: number;
  unpaidInvoices: number;
  aging: AgingBucket[];
  margins: CommercialMarginRow[];
  documentedNetRevenue: number;
  documentedCost: number;
  documentedGrossMargin: number;
  documentedGrossMarginPct?: number;
  ordersWithDocumentedCost: number;
  ordersMissingCost: number;
};

const num=(v:unknown)=>Number(v||0);
const normalized=(value?:string)=>String(value||'').trim().toLowerCase();
const isPaid=(status?:string,paymentStatus?:string)=>['paid','betalt'].includes(normalized(paymentStatus))||['paid','betalt'].includes(normalized(status));
const excluded=(status?:string)=>['test','draft','utkast','cancelled','canceled','kansellert','annullert','void','voided','refunded','refundert'].includes(normalized(status));
const customerName=(row:any)=>row.customer_name||row.commerce_customers?.company||row.commerce_customers?.contact_name||'Kunde';

export async function fetchCommercialFinanceSnapshot(): Promise<CommercialFinanceSnapshot> {
  if(!isSupabaseConfigured)throw new Error('Supabase er ikke konfigurert.');

  const [invoicesRes,ordersRes,productsRes,lotCostRes,batchCurrencyRes,lotCurrencyRes]=await Promise.all([
    supabase.from('commerce_invoices')
      .select('id,invoice_number,order_id,customer_id,customer_name,status,payment_status,total_amount,currency,due_date,paid_date,created_at')
      .order('created_at',{ascending:false}),
    supabase.from('commerce_orders')
      .select('id,order_number,customer_name,status,payment_status,subtotal,discount_amount,total_amount,currency,ordered_at,commerce_customers(company,contact_name),commerce_order_items(id,product_id,lot_id,name,quantity,net_unit_price,total_price)')
      .order('ordered_at',{ascending:false}),
    supabase.from('commerce_products')
      .select('id,name'),
    supabase.from('product_lot_cost_summary')
      .select('lot_id,lot_code,product_id,documented_unit_cost,cost_complete'),
    supabase.from('batch_cost_allocations').select('id').or('currency.neq.EUR,currency.is.null').limit(1),
    supabase.from('product_lot_costs').select('id').or('currency.neq.EUR,currency.is.null').limit(1),
  ]);
  const error=invoicesRes.error||ordersRes.error||productsRes.error||lotCostRes.error||batchCurrencyRes.error||lotCurrencyRes.error;
  if(error)throw error;
  if([...(invoicesRes.data||[]),...(ordersRes.data||[])].some((row:any)=>!excluded(row.status)&&row.currency!=='EUR'))throw new Error('Salg eller faktura i annen valuta krever dokumentert valutakonvertering.');

  if((batchCurrencyRes.data||[]).length||(lotCurrencyRes.data||[]).length)throw new Error('Produksjonskostnad i annen eller ukjent valuta kan ikke brukes i EUR-margin.');

  const aging:Record<AgingBucket['id'],AgingBucket>={
    not_due:{id:'not_due',label:'Ikke forfalt',amount:0,invoices:0},
    '1_30':{id:'1_30',label:'1–30 dager',amount:0,invoices:0},
    '31_60':{id:'31_60',label:'31–60 dager',amount:0,invoices:0},
    '61_90':{id:'61_90',label:'61–90 dager',amount:0,invoices:0},
    '90_plus':{id:'90_plus',label:'Over 90 dager',amount:0,invoices:0},
  };
  let openReceivables=0,overdueReceivables=0,paidInvoices=0,unpaidInvoices=0;
  const now=new Date();
  now.setHours(0,0,0,0);

  for(const inv of invoicesRes.data||[]){
    const total=num((inv as any).total_amount);
    if(total<=0||excluded((inv as any).status))continue;
    if(isPaid((inv as any).status,(inv as any).payment_status)){paidInvoices+=1;continue;}
    unpaidInvoices+=1;
    openReceivables+=total;
    const dueRaw=String((inv as any).due_date||'');
    const due=/^\d{4}-\d{2}-\d{2}$/.test(dueRaw)?new Date(dueRaw+'T00:00:00'):null;
    let bucket:AgingBucket['id']='not_due';
    if(due){
      const diff=Math.floor((now.getTime()-due.getTime())/86400000);
      if(diff>0){
        overdueReceivables+=total;
        if(diff<=30)bucket='1_30';
        else if(diff<=60)bucket='31_60';
        else if(diff<=90)bucket='61_90';
        else bucket='90_plus';
      }
    }
    aging[bucket].amount+=total;
    aging[bucket].invoices+=1;
  }

  const products=new Map((productsRes.data||[]).map((p:any)=>[p.id,p]));
  const lotCosts=new Map((lotCostRes.data||[]).map((l:any)=>[l.lot_id,l]));
  const margins:CommercialMarginRow[]=[];
  for(const order of ordersRes.data||[]){
    if(excluded((order as any).status)||num((order as any).total_amount)<=0)continue;
    const items=Array.isArray((order as any).commerce_order_items)?(order as any).commerce_order_items:[];
    if(!items.length)continue;
    const missing:string[]=[];
    let documentedCost=0;
    for(const item of items){
      const product=products.get(item.product_id) as any;
      const lot=item.lot_id?lotCosts.get(item.lot_id) as any:undefined;
      if(lot?.product_id===item.product_id&&lot?.cost_complete&&lot.documented_unit_cost!=null&&Number(lot.documented_unit_cost)>0&&Number(item.quantity)>0){
        documentedCost+=num(lot.documented_unit_cost)*num(item.quantity);
        continue;
      }
      // A catalog cost is not proof of actual lot cost. Never replace an unconfirmed lot with a generic product price.
      missing.push(item.name||product?.name||item.product_id||'Produkt');
    }
    const subtotal=Number((order as any).subtotal);
    const validLines=items.every((i:any)=>i.net_unit_price!=null&&Number.isFinite(Number(i.net_unit_price))&&Number(i.net_unit_price)>=0&&Number.isFinite(Number(i.quantity))&&Number(i.quantity)>0);
    const expectedSubtotal=items.reduce((s:number,i:any)=>s+Math.round(Number(i.net_unit_price)*Number(i.quantity)*100)/100,0);
    const tolerance=items.reduce((s:number,i:any)=>s+0.01+Number(i.quantity)*0.00005,0);
    // Current order writer stores a net subtotal and gross line totals. Do not infer net revenue from gross totals or ambiguous discounts.
    const netRevenue=validLines&&Number.isFinite(subtotal)&&subtotal>0&&Math.abs(subtotal-expectedSubtotal)<=tolerance&&Number((order as any).discount_amount??0)===0?subtotal:undefined;
    if(netRevenue==null)missing.push('Netto ordregrunnlag / rabatt må avklares');
    const complete=missing.length===0&&netRevenue!=null;
    const grossMargin=complete&&netRevenue!=null?netRevenue-documentedCost:undefined;
    const grossMarginPct=complete&&netRevenue!=null&&netRevenue>0?Math.round(((grossMargin||0)/netRevenue)*1000)/10:undefined;
    margins.push({
      orderId:(order as any).id,
      orderNumber:(order as any).order_number,
      customerName:customerName(order),
      orderedAt:(order as any).ordered_at,
      netRevenue,
      documentedCost:complete?documentedCost:undefined,
      grossMargin,
      grossMarginPct,
      costComplete:complete,
      missingCostProducts:Array.from(new Set(missing)),
    });
  }

  const documented=margins.filter(r=>r.costComplete);
  const documentedNetRevenue=documented.reduce((s,r)=>s+(r.netRevenue??0),0);
  const documentedCost=documented.reduce((s,r)=>s+(r.documentedCost||0),0);
  const documentedGrossMargin=documentedNetRevenue-documentedCost;

  return {
    openReceivables,overdueReceivables,paidInvoices,unpaidInvoices,
    aging:Object.values(aging),
    margins,
    documentedNetRevenue,
    documentedCost,
    documentedGrossMargin,
    documentedGrossMarginPct:documentedNetRevenue>0?Math.round((documentedGrossMargin/documentedNetRevenue)*1000)/10:undefined,
    ordersWithDocumentedCost:documented.length,
    ordersMissingCost:margins.length-documented.length,
  };
}

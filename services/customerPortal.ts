import {
  B2BCustomerProfile,
  CommerceInvoice,
  CommerceMessage,
  CommerceOrder,
  CommerceOrderItem,
  CommerceProduct,
  CommerceShipment,
  UserProfile,
} from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const ORDERS_KEY = 'olivia_b2b_orders_v1';
const MESSAGES_KEY = 'olivia_b2b_messages_v1';

export interface CustomerPortalData {
  customer: B2BCustomerProfile;
  orders: CommerceOrder[];
  invoices: CommerceInvoice[];
  shipments: CommerceShipment[];
  messages: CommerceMessage[];
}

export interface CommerceBusinessMetrics {
  pendingOrders: number;
  shippedOrders: number;
  invoicedOrders: number;
  outstandingInvoices: number;
  paidInvoices: number;
  unpaidAmount: number;
  paidAmount: number;
  orderValue: number;
  openMessages: number;
}

export function customerFromUser(user: UserProfile): B2BCustomerProfile {
  return {
    id: `cust-${user.id}`,
    profileId: user.id,
    company: user.company || '',
    contactName: user.name,
    email: user.email,
    phone: user.phone || '',
    customerType: 'b2b_customer',
    priceTier: 'b2b',
    paymentTerms: 'card',
    billingAddress: user.billingAddress || '',
    shippingAddress: user.shippingAddress || '',
    taxId: user.taxId || '',
    status: 'active',
  };
}

export async function fetchCustomerPortalData(user: UserProfile): Promise<CustomerPortalData> {
  if (!isSupabaseConfigured) throw new Error('Kundeportalen krever aktiv servertilkobling.');
  const customer = await ensureCustomer(customerFromUser(user));
  const [orders, invoices, shipments, messages] = await Promise.all([
    fetchOrders(customer.id),
    fetchInvoices(customer.id),
    fetchShipments(customer.id),
    fetchMessages(customer.id, user.id),
  ]);

  return {
    customer,
    orders,
    invoices,
    shipments,
    messages,
  };
}

export async function saveCustomerProfile(user: UserProfile, customer: B2BCustomerProfile): Promise<B2BCustomerProfile> {
  if(!isSupabaseConfigured)throw new Error('Kundeprofilen ble ikke lagret: servertilkobling mangler.');
  if(customer.profileId!==user.id)throw new Error('Kundeprofilen tilhører ikke innlogget konto.');
  const {data,error}=await supabase.from('commerce_customers').update({
    company:customer.company,contact_name:customer.contactName,email:customer.email,phone:customer.phone||null,
    billing_address:customer.billingAddress||null,shipping_address:customer.shippingAddress||null,tax_id:customer.taxId||null,
    preferred_locale:(customer as any).preferredLocale||'no',
  }).eq('id',customer.id).eq('profile_id',user.id).select('*').single();
  if(error)throw new Error(error.message);
  return rowToCustomer(data);
}

// Store only the outstanding request in this browser tab, scoped to the customer.
// Never generate a new request ID while an earlier outcome is ambiguous.
export type PendingB2BOrder={requestId:string;productId:string;quantity:number;notes:string;total:number};
const pendingKey=(customer:B2BCustomerProfile)=>'olivia_pending_order_v1:'+customer.profileId+':'+customer.id;
export function getPendingB2BOrder(customer:B2BCustomerProfile):PendingB2BOrder|null{
  const raw=sessionStorage.getItem(pendingKey(customer));
  if(!raw)return null;
  const p=JSON.parse(raw) as PendingB2BOrder;
  if(!p.requestId||!p.productId||!Number.isSafeInteger(p.quantity)||p.quantity<=0||!Number.isFinite(p.total)||p.total<=0||typeof p.notes!=='string')throw new Error('Bestillingsreferansen kan ikke leses. Kontakt Doña Anna før ny bestilling.');
  return p;
}
export function acknowledgePendingB2BOrder(customer:B2BCustomerProfile,orderId:string){
  const pending=getPendingB2BOrder(customer);
  if(pending&&orderId==='order-'+pending.requestId)sessionStorage.removeItem(pendingKey(customer));
}
export async function retryPendingB2BOrder(customer:B2BCustomerProfile):Promise<CommerceOrder>{
  if(!isSupabaseConfigured)throw new Error('Servertilkobling mangler. Bestillingsstatus er uavklart.');
  const p=getPendingB2BOrder(customer);
  if(!p)throw new Error('Ingen uavklart bestilling i denne nettleserfanen.');
  // Check for a previously committed order before checking current stock/price.
  const existing=await supabase.from('commerce_orders').select('*, commerce_order_items(*)').eq('id','order-'+p.requestId).eq('customer_id',customer.id).maybeSingle();
  if(existing.error)throw new Error(existing.error.message);
  if(existing.data){
    if(!existing.data.commerce_order_items?.length)throw new Error('Ordren finnes, men varelinjen er uavklart. Kontakt Doña Anna.');
    acknowledgePendingB2BOrder(customer,existing.data.id);return rowToOrder(existing.data);
  }
  const {data,error}=await supabase.rpc('place_b2b_order_atomic',{
    p_customer_id:customer.id,p_product_id:p.productId,p_quantity:p.quantity,p_notes:p.notes,
    p_request_id:p.requestId,p_expected_total:p.total,
  });
  if(error){
    // P0001 is an explicit business-rule rejection from PostgreSQL, not a network timeout.
    // Read the original reference again before permitting a new attempt.
    if(error.code==='P0001'){
      const check=await supabase.from('commerce_orders').select('*, commerce_order_items(*)').eq('id','order-'+p.requestId).eq('customer_id',customer.id).maybeSingle();
      if(!check.error&&check.data?.commerce_order_items?.length){acknowledgePendingB2BOrder(customer,check.data.id);return rowToOrder(check.data);}
      if(!check.error&&!check.data){sessionStorage.removeItem(pendingKey(customer));throw new Error(error.message);}
    }
    throw new Error('Bestillingen er ikke bekreftet. Bruk «Kontroller / forsøk samme ordre» før ny bestilling. '+error.message);
  }
  if(!data?.id||!Array.isArray(data.commerce_order_items)||!data.commerce_order_items.length)throw new Error('Ordrebekreftelsen er uavklart. Kontroller samme ordre.');
  acknowledgePendingB2BOrder(customer,data.id);
  return rowToOrder(data);
}

export async function placeCustomerOrder(customer:B2BCustomerProfile,product:CommerceProduct,quantity:number,notes:string):Promise<CommerceOrder>{
  if(!isSupabaseConfigured)throw new Error('Bestilling kan ikke registreres uten aktiv servertilkobling.');
  if(getPendingB2BOrder(customer))throw new Error('Det finnes en uavklart ordre. Kontroller den før ny bestilling.');
  if(!Number.isSafeInteger(quantity)||quantity<=0)throw new Error('Antall må være et positivt heltall.');
  if(quantity>Number(product.stock||0))throw new Error('Ordren er større enn bekreftet tilgjengelig lager.');
  const vatConfigured=Boolean((product as any).vatConfigured),priceBasis=(product as any).priceBasis,vatRate=Number((product as any).vatRate);
  if(!vatConfigured||!['gross','net'].includes(priceBasis)||!Number.isFinite(vatRate)||vatRate<0||vatRate>100)throw new Error('IVA/prisgrunnlag er ikke bekreftet.');
  const basePrice=customer.priceTier==='b2b'?Number(product.priceB2b||0):Number(product.priceRetail||parsePrice(product.price));
  if(!Number.isFinite(basePrice)||basePrice<=0)throw new Error('Pris er ikke satt for dette produktet.');
  const total=Math.round((priceBasis==='gross'?basePrice:basePrice*(1+vatRate/100))*quantity*100)/100;
  if(!Number.isFinite(total)||total<=0)throw new Error('Ugyldig ordresum.');
  const pending:PendingB2BOrder={requestId:crypto.randomUUID(),productId:product.id,quantity,notes:(notes||'').slice(0,4000),total};
  // If session storage cannot persist the reference, do not send an order.
  sessionStorage.setItem(pendingKey(customer),JSON.stringify(pending));
  return retryPendingB2BOrder(customer);
}

export async function sendCustomerMessage(customer: B2BCustomerProfile, profileId: string, subject: string, body: string): Promise<CommerceMessage> {
  const message: CommerceMessage = {
    id: `msg-${Date.now()}`,
    customerId: customer.id,
    profileId,
    subject,
    body,
    status: 'Ny',
    direction: 'customer_to_admin',
    createdAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured) throw new Error('Meldingen ble ikke sendt: servertilkobling mangler.');

  const { error } = await supabase
    .from('commerce_messages')
    .insert(messageToRow(message));
  if (error) throw new Error(error.message);
  return message;
}

export async function fetchAdminPortalRows(): Promise<{
  customers: Array<Record<string, string | number>>;
  orders: Array<Record<string, string | number>>;
  invoices: Array<Record<string, string | number>>;
  shipments: Array<Record<string, string | number>>;
  messages: Array<Record<string, string | number>>;
}> {
  const localOrders = loadLocalOrders();
  const localMessages = loadLocalMessages();
  if (!isSupabaseConfigured) {
    return {
      customers: [],
      orders: localOrders.map(orderToAdminRow),
      invoices: [],
      shipments: [],
      messages: localMessages.map(messageToAdminRow),
    };
  }

  const [customersRes, ordersRes, invoicesRes, shipmentsRes, messagesRes] = await Promise.all([
    supabase.from('commerce_customers').select('*').order('created_at', { ascending: false }),
    supabase.from('commerce_orders').select('*').order('created_at', { ascending: false }),
    supabase.from('commerce_invoices').select('*').order('created_at', { ascending: false }),
    supabase.from('commerce_shipments').select('*').order('created_at', { ascending: false }),
    supabase.from('commerce_messages').select('*').order('created_at', { ascending: false }),
  ]);

  return {
    customers: (customersRes.data ?? []).map(customerToAdminRow),
    orders: (ordersRes.data ?? []).map(rawOrderToAdminRow),
    invoices: (invoicesRes.data ?? []).map(rawInvoiceToAdminRow),
    shipments: (shipmentsRes.data ?? []).map(rawShipmentToAdminRow),
    messages: (messagesRes.data ?? []).map(rawMessageToAdminRow),
  };
}

export async function fetchCommerceBusinessMetrics(strict = false): Promise<CommerceBusinessMetrics> {
  if (!isSupabaseConfigured) {
    if (strict) throw new Error('Supabase er ikke konfigurert.');
    const localOrders = loadLocalOrders();
    const localMessages = loadLocalMessages();
    return calculateMetrics(localOrders.filter(order => order.status.toLowerCase() !== 'test'), [], localMessages);
  }

  const [ordersRes, invoicesRes, messagesRes] = await Promise.all([
    supabase.from('commerce_orders').select('*'),
    supabase.from('commerce_invoices').select('*'),
    supabase.from('commerce_messages').select('*'),
  ]);

  const error = ordersRes.error || invoicesRes.error || messagesRes.error;
  if (strict && error) throw new Error(error.message);
  const orders = (ordersRes.data ?? []).map(rowToOrder)
    .filter(order => order.status.toLowerCase() !== 'test' && order.totalAmount > 0);
  const invoices = (invoicesRes.data ?? []).map(rowToInvoice);
  const messages = (messagesRes.data ?? []).map(rowToMessage);

  return calculateMetrics(orders, invoices, messages);
}

function loadLocalOrders(): CommerceOrder[] {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
  } catch {
    return [];
  }
}

function loadLocalMessages(): CommerceMessage[] {
  try {
    return JSON.parse(localStorage.getItem(MESSAGES_KEY) || '[]');
  } catch {
    return [];
  }
}

function calculateMetrics(
  orders: CommerceOrder[],
  invoices: CommerceInvoice[],
  messages: CommerceMessage[],
): CommerceBusinessMetrics {
  const normalizedStatus = (value: string) => value.toLowerCase();
  const pendingOrders = orders.filter(order => {
    const status = normalizedStatus(order.status);
    return ['mottatt', 'ny', 'tilbud', 'draft', 'pakkes', 'venter'].some(term => status.includes(term));
  }).length;
  const shippedOrders = orders.filter(order => {
    const status = normalizedStatus(order.status);
    return ['sendt', 'shipped', 'på vei', 'levert'].some(term => status.includes(term));
  }).length;
  const paidInvoices = invoices.filter(invoice => ['betalt','paid'].includes(normalizedStatus(invoice.status).trim())).length;
  const outstandingInvoices = invoices.filter(invoice => {
    const status = normalizedStatus(invoice.status);
    return !['betalt','paid','kreditert','credited','cancelled','canceled','kansellert','utkast','draft'].includes(status.trim());
  });
  const invoicedOrderIds = new Set(invoices.map(invoice => invoice.orderId).filter(Boolean));

  return {
    pendingOrders,
    shippedOrders,
    invoicedOrders: invoicedOrderIds.size || invoices.length,
    outstandingInvoices: outstandingInvoices.length,
    paidInvoices,
    unpaidAmount: outstandingInvoices.reduce((sum, invoice) => sum + invoice.totalAmount, 0),
    paidAmount: invoices
      .filter(invoice => ['betalt','paid'].includes(normalizedStatus(invoice.status).trim()))
      .reduce((sum, invoice) => sum + invoice.totalAmount, 0),
    orderValue: orders.reduce((sum, order) => sum + order.totalAmount, 0),
    openMessages: messages.filter(message => {
      const status = normalizedStatus(message.status);
      return status.includes('ny') || status.includes('open') || status.includes('åpen');
    }).length,
  };
}

async function ensureCustomer(customer: B2BCustomerProfile): Promise<B2BCustomerProfile> {
  const { data, error } = await supabase
    .from('commerce_customers')
    .select('*')
    .eq('profile_id', customer.profileId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return rowToCustomer(data);

  const { data: inserted, error: insertError } = await supabase
    .from('commerce_customers')
    .insert(customerToRow(customer))
    .select('*')
    .single();
  if (insertError) throw new Error(insertError.message);
  return rowToCustomer(inserted);
}

async function fetchOrders(customerId: string): Promise<CommerceOrder[]> {
  const { data, error } = await supabase
    .from('commerce_orders')
    .select('*, commerce_order_items(*)')
    .eq('customer_id', customerId)
    .order('ordered_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToOrder);
}

async function fetchInvoices(customerId: string): Promise<CommerceInvoice[]> {
  const { data, error } = await supabase
    .from('commerce_invoices')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToInvoice);
}

async function fetchShipments(customerId: string): Promise<CommerceShipment[]> {
  const { data, error } = await supabase
    .from('commerce_shipments')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToShipment);
}

async function fetchMessages(customerId: string, profileId: string): Promise<CommerceMessage[]> {
  const { data, error } = await supabase
    .from('commerce_messages')
    .select('*')
    .or(`customer_id.eq.${customerId},profile_id.eq.${profileId}`)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToMessage);
}

function customerToRow(customer: B2BCustomerProfile) {
  return {
    id: customer.id,
    profile_id: customer.profileId ?? null,
    company: customer.company,
    contact_name: customer.contactName,
    email: customer.email,
    phone: customer.phone ?? null,
    customer_type: customer.customerType,
    price_tier: customer.priceTier,
    payment_terms: customer.paymentTerms,
    payment_terms_days: (customer as any).paymentTermsDays ?? null,
    preferred_locale: (customer as any).preferredLocale ?? 'no',
    billing_address: customer.billingAddress ?? null,
    shipping_address: customer.shippingAddress ?? null,
    tax_id: customer.taxId ?? null,
    status: customer.status,
    notes: customer.notes ?? null,
  };
}

function rowToCustomer(row: any): B2BCustomerProfile {
  return {
    id: row.id,
    profileId: row.profile_id ?? undefined,
    company: row.company ?? '',
    contactName: row.contact_name ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    customerType: row.customer_type ?? 'b2b_customer',
    priceTier: row.price_tier ?? 'b2b',
    paymentTerms: row.payment_terms ?? 'card',
    paymentTermsDays: row.payment_terms_days ?? undefined,
    preferredLocale: row.preferred_locale ?? 'no',
    billingAddress: row.billing_address ?? '',
    shippingAddress: row.shipping_address ?? '',
    taxId: row.tax_id ?? '',
    status: row.status ?? 'active',
    notes: row.notes ?? undefined,
  };
}

function orderToRow(order: CommerceOrder) {
  return {
    id: order.id,
    order_number: order.orderNumber,
    customer_id: order.customerId ?? null,
    customer_name: (order as any).customerName ?? null,
    order_type: 'order',
    status: order.status,
    payment_status: order.paymentStatus,
    subtotal: (order as any).subtotal ?? order.totalAmount,
    tax_amount: (order as any).taxAmount ?? 0,
    shipping_cost: 0,
    discount_amount: 0,
    total_amount: order.totalAmount,
    currency: order.currency,
    shipping_address: order.shippingAddress ?? null,
    billing_address: order.billingAddress ?? null,
    notes: order.notes ?? null,
    ordered_at: order.orderedAt,
  };
}

function orderItemToRow(item: CommerceOrderItem, orderId: string) {
  return {
    id: item.id,
    order_id: orderId,
    product_id: item.productId ?? null,
    name: item.name,
    sku: item.sku ?? null,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    net_unit_price: (item as any).netUnitPrice ?? null,
    gross_unit_price: (item as any).grossUnitPrice ?? item.unitPrice,
    tax_rate: (item as any).vatRate ?? 0,
    tax_amount: (item as any).taxAmount ?? 0,
    price_basis: (item as any).priceBasis ?? null,
    total_price: item.totalPrice,
    line_total: item.totalPrice,
  };
}

function rowToOrder(row: any): CommerceOrder {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id ?? undefined,
    status: row.status,
    paymentStatus: row.payment_status,
    totalAmount: Number(row.total_amount ?? 0),
    currency: row.currency ?? 'EUR',
    shippingAddress: row.shipping_address ?? undefined,
    billingAddress: row.billing_address ?? undefined,
    notes: row.notes ?? undefined,
    orderedAt: row.ordered_at ?? row.created_at,
    items: (row.commerce_order_items ?? []).map((item: any) => ({
      id: item.id,
      orderId: item.order_id,
      productId: item.product_id ?? undefined,
      name: item.name,
      sku: item.sku ?? undefined,
      quantity: Number(item.quantity ?? 1),
      unitPrice: Number(item.gross_unit_price ?? item.unit_price ?? 0),
      totalPrice: Number(item.total_price ?? item.line_total ?? 0),
    })),
  };
}

function rowToInvoice(row: any): CommerceInvoice {
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    orderId: row.order_id ?? undefined,
    customerId: row.customer_id ?? undefined,
    status: row.status,
    totalAmount: Number(row.total_amount ?? 0),
    currency: row.currency ?? 'EUR',
    dueDate: row.due_date ?? undefined,
    paidDate: row.paid_date ?? undefined,
    pdfUrl: row.pdf_url ?? undefined,
  };
}

function rowToShipment(row: any): CommerceShipment {
  return {
    id: row.id,
    orderId: row.order_id ?? undefined,
    customerId: row.customer_id ?? undefined,
    carrier: row.carrier ?? undefined,
    trackingNumber: row.tracking_number ?? undefined,
    status: row.status,
    trackingUrl: row.tracking_url ?? undefined,
    shippedAt: row.shipped_at ?? undefined,
    deliveredAt: row.delivered_at ?? undefined,
  };
}

function messageToRow(message: CommerceMessage) {
  return {
    id: message.id,
    customer_id: message.customerId ?? null,
    profile_id: message.profileId ?? null,
    subject: message.subject,
    body: message.body,
    status: message.status,
    direction: message.direction,
    created_at: message.createdAt,
  };
}

function rowToMessage(row: any): CommerceMessage {
  return {
    id: row.id,
    customerId: row.customer_id ?? undefined,
    profileId: row.profile_id ?? undefined,
    subject: row.subject ?? '',
    body: row.body ?? '',
    status: row.status ?? 'Ny',
    direction: row.direction ?? 'customer_to_admin',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

function parsePrice(price: string): number {
  const parsed = Number(price.replace(/[^\d,.]/g, '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
}

function money(value: number, currency = 'EUR'): string {
  return `${currency === 'EUR' ? '€' : currency} ${value.toFixed(2)}`;
}

function shortDate(value?: string): string {
  return value ? new Date(value).toLocaleDateString('no-NO') : '-';
}

function defaultOrders(customerId: string): CommerceOrder[] {
  return [{
    id: 'demo-order-1',
    orderNumber: 'DA-2026-0018',
    customerId,
    status: 'Sendt',
    paymentStatus: 'Betalt',
    totalAmount: 468,
    currency: 'EUR',
    orderedAt: '2026-04-18T10:00:00.000Z',
    items: [{ id: 'demo-item-1', name: 'Verde Alto', sku: 'DA-VA-500', quantity: 24, unitPrice: 19.5, totalPrice: 468 }],
  }];
}

function defaultInvoices(customerId: string): CommerceInvoice[] {
  return [{
    id: 'demo-invoice-1',
    invoiceNumber: 'INV-2026-0042',
    customerId,
    orderId: 'demo-order-1',
    status: 'Betalt',
    totalAmount: 468,
    currency: 'EUR',
    dueDate: '2026-05-02',
    paidDate: '2026-04-22',
  }];
}

function defaultShipments(customerId: string): CommerceShipment[] {
  return [{
    id: 'demo-shipment-1',
    customerId,
    orderId: 'demo-order-1',
    carrier: 'DHL',
    trackingNumber: 'DA-TRACE-1842',
    status: 'På vei',
    shippedAt: '2026-04-23T09:00:00.000Z',
    trackingUrl: '#',
  }];
}

function orderToAdminRow(order: CommerceOrder): Record<string, string | number> {
  return {
    ordre: order.orderNumber,
    kunde: order.customerId ?? '-',
    varer: order.items.map(item => `${item.quantity} x ${item.name}`).join(', '),
    total: money(order.totalAmount, order.currency),
    status: order.status,
    betaling: order.paymentStatus,
  };
}

function rawOrderToAdminRow(row: any): Record<string, string | number> {
  return {
    ordre: row.order_number,
    kunde: row.customer_id ?? '-',
    total: money(Number(row.total_amount ?? 0), row.currency ?? 'EUR'),
    status: row.status,
    betaling: row.payment_status,
    dato: shortDate(row.ordered_at),
  };
}

function customerToAdminRow(row: any): Record<string, string | number> {
  return {
    kunde: row.company || row.contact_name,
    kontakt: row.contact_name,
    epost: row.email,
    type: row.customer_type,
    status: row.status,
    betaling: row.payment_terms_days != null ? `${row.payment_terms_days} dager` : (row.payment_terms ?? '-'),
    språk: row.preferred_locale ?? 'no',
  };
}

function rawInvoiceToAdminRow(row: any): Record<string, string | number> {
  return {
    faktura: row.invoice_number,
    ordre: row.order_id ?? '-',
    kunde: row.customer_id ?? '-',
    total: money(Number(row.total_amount ?? 0), row.currency ?? 'EUR'),
    status: row.status,
    forfall: row.due_date ?? '-',
  };
}

function rawShipmentToAdminRow(row: any): Record<string, string | number> {
  return {
    ordre: row.order_id ?? '-',
    transportør: row.carrier ?? '-',
    sporing: row.tracking_number ?? '-',
    status: row.status,
    sendt: shortDate(row.shipped_at),
  };
}

function messageToAdminRow(message: CommerceMessage): Record<string, string | number> {
  return {
    emne: message.subject,
    kunde: message.customerId ?? '-',
    status: message.status,
    retning: message.direction === 'customer_to_admin' ? 'Fra kunde' : 'Til kunde',
    dato: shortDate(message.createdAt),
  };
}

function rawMessageToAdminRow(row: any): Record<string, string | number> {
  return messageToAdminRow(rowToMessage(row));
}

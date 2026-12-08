import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';

/**
 * Jury fix G3 (0259) — an order's lines, whether it is paid, and where it goes.
 *
 * Line 1 is the order's own (written by the `orders_first_line` trigger, and it follows the order's columns). The owner
 * adds more here and may take an added one off again; line 1 is never taken off — an order is never empty. The order's
 * total moves with what is added or taken off, by the line's own amount, only when the line has a price and the order
 * a total: a total that was never stated is not made up from part of the basket.
 */

export const PAYMENT_STATES = ['unpaid', 'part_paid', 'paid', 'refunded'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];
export const isPaymentState = (s: unknown): s is PaymentState => typeof s === 'string' && (PAYMENT_STATES as readonly string[]).includes(s);

export type OrderLine = {
  readonly position: number;
  readonly productId: string | null;
  readonly productName: string | null;
  readonly productNameZh: string | null;
  readonly description: string | null;
  readonly option: string | null;
  readonly quantity: number;
  readonly unit: string;
  readonly unitPrice: string | null;
};

export async function readOrderLines(tx: Tx, businessId: BusinessId, orderId: string): Promise<OrderLine[]> {
  return (await sql<{
    position: number; product_id: string | null; name: string | null; name_zh: string | null; description: string | null;
    option_text: string | null; quantity: number; unit: string; unit_price: string | null;
  }>`
    select l.position, l.product_id::text, p.name, p.name_zh, l.description, l.option_text, l.quantity, l.unit,
           l.unit_price::text as unit_price
      from order_lines l
      left join products p on p.id = l.product_id and p.business_id = l.business_id
     where l.business_id = ${businessId}::uuid and l.order_id = ${orderId}::uuid and l.removed_at is null
     order by l.position`.execute(tx)).rows.map((r) => ({
    position: r.position, productId: r.product_id, productName: r.name, productNameZh: r.name_zh,
    description: r.description, option: r.option_text, quantity: Number(r.quantity), unit: r.unit, unitPrice: r.unit_price,
  }));
}

export type NewLine = {
  readonly productId: string | null;
  readonly description: string | null;
  readonly option: string | null;
  readonly quantity: number;
  readonly unitPrice: string | null;
  readonly actor: string;
};

/** Adds a line at the end. Null when the order is not this workspace's, or the product is not. */
export async function addOrderLine(tx: Tx, businessId: BusinessId, orderId: string, line: NewLine): Promise<number | null> {
  const order = (await sql<{ unit: string }>`
    select unit from orders where id = ${orderId}::uuid and business_id = ${businessId}::uuid for update`.execute(tx)).rows[0];
  if (!order) return null;
  let unit = order.unit;
  if (line.productId) {
    const p = (await sql<{ unit: string | null }>`
      select unit from products where id = ${line.productId}::uuid and business_id = ${businessId}::uuid`.execute(tx)).rows[0];
    if (!p) return null;
    unit = p.unit ?? unit;
  }
  const position = (await sql<{ n: number }>`
    insert into order_lines (business_id, order_id, position, product_id, description, option_text, quantity, unit, unit_price, added_by)
    select ${businessId}::uuid, ${orderId}::uuid, coalesce(max(position), 0) + 1, ${line.productId}::uuid, ${line.description},
           ${line.option}, ${line.quantity}, ${unit}, ${line.unitPrice}::numeric, ${line.actor}
      from order_lines where order_id = ${orderId}::uuid
    returning position as n`.execute(tx)).rows[0]?.n;
  if (position === undefined) return null;
  if (line.unitPrice !== null) {
    await sql`update orders set total_value_usd = total_value_usd + round(${line.quantity}::numeric * ${line.unitPrice}::numeric, 2)
               where id = ${orderId}::uuid and business_id = ${businessId}::uuid and total_value_usd is not null`.execute(tx);
  }
  return Number(position);
}

/** Takes an added line off: kept, marked as taken off (the app role deletes nothing). Line 1 is the order's own and stays. */
export async function removeOrderLine(tx: Tx, businessId: BusinessId, orderId: string, position: number, actor: string): Promise<boolean> {
  if (!Number.isInteger(position) || position < 2) return false;
  const gone = (await sql<{ quantity: number; unit_price: string | null }>`
    update order_lines set removed_at = now(), removed_by = ${actor}
     where business_id = ${businessId}::uuid and order_id = ${orderId}::uuid and position = ${position} and removed_at is null
    returning quantity, unit_price::text as unit_price`.execute(tx)).rows[0];
  if (!gone) return false;
  if (gone.unit_price !== null) {
    await sql`update orders set total_value_usd = total_value_usd - round(${gone.quantity}::numeric * ${gone.unit_price}::numeric, 2)
               where id = ${orderId}::uuid and business_id = ${businessId}::uuid and total_value_usd is not null`.execute(tx);
  }
  return true;
}

export async function setPaymentState(tx: Tx, businessId: BusinessId, orderId: string, state: PaymentState, at: Date): Promise<boolean> {
  const r = await sql`
    update orders set payment_status = ${state}, payment_status_at = ${at}
     where id = ${orderId}::uuid and business_id = ${businessId}::uuid`.execute(tx);
  return Number(r.numAffectedRows ?? 0) === 1;
}

export async function setShippingAddress(tx: Tx, businessId: BusinessId, orderId: string, address: string | null): Promise<boolean> {
  const r = await sql`
    update orders set shipping_address = ${address}
     where id = ${orderId}::uuid and business_id = ${businessId}::uuid`.execute(tx);
  return Number(r.numAffectedRows ?? 0) === 1;
}

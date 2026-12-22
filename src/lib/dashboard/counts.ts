/**
 * "What needs attention" counts for the dashboard: the sidebar badges (/api/admin/nav-counts) and
 * the overview read the same numbers, so they never disagree. Server-only; every count is
 * defensive (a missing table or column gives null, never an error).
 */
import { adminClient } from '@/lib/supabase/admin'

type Db = ReturnType<typeof adminClient>

export interface AttentionCounts {
  mail: number | null              // unread mail from outside addresses
  requests: number | null          // contact + packaging requests still "new"
  buyer_requests: number | null    // buyer requests not yet handled
  supplier_offers: number | null   // supplier offers not yet reviewed
  discoveries: number | null       // trend discoveries waiting for review
  partner_orders: number | null    // label orders in progress
}

async function count(q: PromiseLike<{ count: number | null; error: unknown }>): Promise<number | null> {
  try { const { count: n, error } = await q; return error ? null : (n ?? 0) } catch { return null }
}

export async function attentionCounts(db: Db = adminClient()): Promise<AttentionCounts> {
  const head = { count: 'exact' as const, head: true }
  const fresh = 'answers->>_status.is.null,answers->>_status.eq.new'
  const [mail, rfq, pack, buyer, offers, disc, orders] = await Promise.all([
    count(db.from('inbound_emails').select('id', head).is('read_at', null).is('archived_at', null).not('from_email', 'ilike', '%@crate.ae')),
    count(db.from('rfq_requests').select('id', head).eq('status', 'new')),
    count(db.from('packaging_plans').select('id', head).eq('status', 'new')),
    count(db.from('tool_leads').select('id', head).eq('tool', 'buyer_request').or(fresh)),
    count(db.from('tool_leads').select('id', head).eq('tool', 'supplier_offer').or(fresh)),
    count(db.from('trend_discoveries').select('id', head).eq('status', 'pending')),
    count(db.from('partner_orders').select('id', head).not('status', 'in', '(delivered,cancelled)')),
  ])
  return {
    mail,
    requests: rfq === null && pack === null ? null : (rfq ?? 0) + (pack ?? 0),
    buyer_requests: buyer,
    supplier_offers: offers,
    discoveries: disc,
    partner_orders: orders,
  }
}

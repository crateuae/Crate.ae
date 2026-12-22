/**
 * Unified Mail — server queries behind /api/admin/mail. Reads inbound_emails (what arrived at
 * uae@/info@) and outbound_emails (what the platform sent), and resolves the records each address
 * or message is linked to (buyer requests, supplier offers, contact/packaging requests, campaigns,
 * directory suppliers, label orders). Works before supabase/mail_unified.sql is run: the sent log
 * and read/archive state are then simply empty (see mailSetup).
 */
import { adminClient } from '@/lib/supabase/admin'
import { cleanEmail } from '@/lib/email/normalize'
import { assessInboundRisk, htmlToText } from '@/lib/security/inbound-risk'
import { cleanInboundHtml } from '@/lib/mail/html'
import { requestRef } from '@/lib/sourcing/model'
import { offerRef } from '@/lib/supplier-offers/model'
import {
  MAILBOXES, isOwnAddress, isRefType,
  type Attachment, type Conversation, type Folder, type MailMessage, type MailSetup, type RefType, type RelatedRecord, type RiskLevel,
} from './model'

type Db = ReturnType<typeof adminClient>
type Row = Record<string, unknown>
const s = (v: unknown) => (typeof v === 'string' ? v : '')
const DAY = 86_400_000

export async function mailSetup(db: Db): Promise<MailSetup> {
  const [o, st] = await Promise.all([
    db.from('outbound_emails').select('id').limit(1),
    db.from('inbound_emails').select('read_at').limit(1),
  ])
  return { outbound: !o.error, state: !st.error }
}

/** Keep search text safe inside a PostgREST or() filter. */
const cleanQ = (q: string) => q.replace(/[,()*%\\"'`:;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)

function textOf(r: Row): string {
  const t = s(r.body_text)
  return t.trim() ? t : (s(r.body_html) ? htmlToText(s(r.body_html)) : '')
}

// ── Conversation list ─────────────────────────────────────────────────────────
export async function listConversations(db: Db, setup: MailSetup, opts: { folder: Folder; q?: string }) {
  const q = cleanQ(opts.q ?? '')
  let iq = db.from('inbound_emails')
    .select('id, from_email, to_email, subject, created_at, from_name:raw->>from_name' + (setup.state ? ', read_at, archived_at, ref_type, ref_id' : ''))
    .order('created_at', { ascending: false }).limit(1000)
  if (q) iq = iq.or(`subject.ilike."*${q}*",body_text.ilike."*${q}*",from_email.ilike."*${q}*"`)
  let oq = setup.outbound
    ? db.from('outbound_emails').select('id, from_email, to_email, subject, created_at, kind, ref_type, ref_id, status').order('created_at', { ascending: false }).limit(1000)
    : null
  if (oq && q) oq = oq.or(`subject.ilike."*${q}*",body_text.ilike."*${q}*",to_email.ilike."*${q}*"`)
  const [ins, outs] = await Promise.all([iq, oq ?? Promise.resolve({ data: [] as Row[] })])
  const inRows = ((ins.data ?? []) as unknown) as Row[]
  const outRows = ((outs.data ?? []) as unknown) as Row[]

  type Acc = Conversation & { archivedIn: number; lastId: string; lastRisk?: RiskLevel }
  const map = new Map<string, Acc>()
  const get = (contact: string, at: string, dir: 'in' | 'out', id: string, subject: string | null): Acc => {
    let c = map.get(contact)
    if (!c) {
      c = { contact, name: null, last_at: at, last_dir: dir, subject, snippet: '', count: 0, inbound: 0, outbound: 0, unread: 0, archived: false, mailbox: null, risk: 'low', refs: [], archivedIn: 0, lastId: id }
      map.set(contact, c)
    } else if (at > c.last_at) {
      Object.assign(c, { last_at: at, last_dir: dir, subject, lastId: id })
    }
    return c
  }
  const addRef = (c: Acc, t: unknown, id: unknown) => {
    if (isRefType(t) && typeof id === 'string' && id && !c.refs.some(r => r.type === t && r.id === id)) c.refs.push({ type: t, id })
  }

  for (const r of inRows) {
    const contact = cleanEmail(r.from_email)
    if (!contact || isOwnAddress(contact)) continue // our own copies (e.g. BCC to uae@) are not conversations
    const c = get(contact, s(r.created_at), 'in', s(r.id), s(r.subject) || null)
    c.count++; c.inbound++
    if (setup.state && !r.read_at && !r.archived_at) c.unread++
    if (r.archived_at) c.archivedIn++
    if (!c.name && s(r.from_name)) c.name = s(r.from_name)
    const box = cleanEmail(r.to_email)
    if (!c.mailbox && box && (MAILBOXES as readonly string[]).includes(box)) c.mailbox = box
    if (c.lastRisk === undefined) c.lastRisk = assessInboundRisk({ from_email: contact, subject: s(r.subject) }).level
    addRef(c, r.ref_type, r.ref_id)
  }
  for (const r of outRows) {
    const contact = cleanEmail(r.to_email)
    if (!contact || isOwnAddress(contact)) continue
    const c = get(contact, s(r.created_at), 'out', s(r.id), s(r.subject) || null)
    c.count++; c.outbound++
    const box = cleanEmail(r.from_email)
    if (!c.mailbox && box) c.mailbox = box
    addRef(c, r.ref_type, r.ref_id)
  }

  const all = [...map.values()].map(c => ({ ...c, archived: c.inbound > 0 && c.archivedIn === c.inbound, risk: c.lastRisk ?? 'low' }))
  const inFolder = (c: Acc, f: Folder) =>
    f === 'inbox' ? c.inbound > 0 && !c.archived
      : f === 'unread' ? c.unread > 0
        : f === 'sent' ? c.outbound > 0
          : f === 'archived' ? c.archived
            : true
  const counts: Record<Folder, number> = { inbox: 0, unread: 0, sent: 0, all: 0, archived: 0 }
  for (const c of all) for (const f of Object.keys(counts) as Folder[]) if (inFolder(c, f)) counts[f]++

  const list = all.filter(c => inFolder(c, opts.folder)).sort((a, b) => (a.last_at < b.last_at ? 1 : -1)).slice(0, 300)

  // Snippets for the visible top of the list.
  const top = list.slice(0, 80)
  const inIds = top.filter(c => c.last_dir === 'in').map(c => c.lastId)
  const outIds = top.filter(c => c.last_dir === 'out').map(c => c.lastId)
  const [bi, bo] = await Promise.all([
    inIds.length ? db.from('inbound_emails').select('id, body_text').in('id', inIds) : Promise.resolve({ data: [] as Row[] }),
    outIds.length && setup.outbound ? db.from('outbound_emails').select('id, body_text').in('id', outIds) : Promise.resolve({ data: [] as Row[] }),
  ])
  const body = new Map<string, string>()
  for (const r of [...((bi.data ?? []) as Row[]), ...((bo.data ?? []) as Row[])]) body.set(s(r.id), s(r.body_text))
  const conversations: Conversation[] = list.map(({ archivedIn: _a, lastId, lastRisk: _r, ...c }) => ({
    ...c, snippet: (body.get(lastId) ?? '').replace(/\s+/g, ' ').trim().slice(0, 140),
  }))
  return { conversations, counts }
}

// ── One conversation (by address and/or by record) ────────────────────────────
export async function getThread(db: Db, setup: MailSetup, opts: { contact: string | null; ref: { type: RefType; id: string } | null }) {
  const emails = new Set<string>()
  if (opts.contact && !isOwnAddress(opts.contact)) emails.add(opts.contact)
  const ref = opts.ref
  if (ref) {
    const [o, i] = await Promise.all([
      setup.outbound ? db.from('outbound_emails').select('to_email').eq('ref_type', ref.type).eq('ref_id', ref.id).limit(50) : Promise.resolve({ data: [] as Row[] }),
      setup.state ? db.from('inbound_emails').select('from_email').eq('ref_type', ref.type).eq('ref_id', ref.id).limit(50) : Promise.resolve({ data: [] as Row[] }),
    ])
    for (const r of (o.data ?? []) as Row[]) { const e = cleanEmail(r.to_email); if (e && !isOwnAddress(e)) emails.add(e) }
    for (const r of (i.data ?? []) as Row[]) { const e = cleanEmail(r.from_email); if (e && !isOwnAddress(e)) emails.add(e) }
  }
  const list = [...emails]
  if (!list.length) return { messages: [] as MailMessage[], contacts: [] as string[] }

  const [ins, outs] = await Promise.all([
    db.from('inbound_emails')
      .select('id, from_email, to_email, subject, body_text, body_html, created_at, raw' + (setup.state ? ', read_at, ref_type, ref_id' : ''))
      .in('from_email', list).order('created_at', { ascending: false }).limit(100),
    setup.outbound
      ? db.from('outbound_emails').select('id, from_email, to_email, cc, subject, body_text, body_html, created_at, kind, ref_type, ref_id, status, error')
        .in('to_email', list).order('created_at', { ascending: false }).limit(100)
      : Promise.resolve({ data: [] as Row[] }),
  ])

  const messages: MailMessage[] = []
  for (const r of ((ins.data ?? []) as unknown) as Row[]) {
    const raw = (r.raw ?? {}) as Row
    const text = textOf(r)
    const clean = cleanInboundHtml(s(r.body_html))
    const atts = Array.isArray(raw.attachments) ? (raw.attachments as Row[]) : []
    messages.push({
      id: s(r.id), dir: 'in', at: s(r.created_at),
      from: s(r.from_email), from_name: s(raw.from_name) || null, to: s(r.to_email),
      cc: Array.isArray(raw.cc) ? (raw.cc as unknown[]).map(s).filter(Boolean) : [],
      subject: s(r.subject) || null, text: text.slice(0, 100_000),
      html: clean.html || null, remote_images: clean.remoteImages,
      read: setup.state ? !!r.read_at : true,
      ref_type: isRefType(r.ref_type) ? r.ref_type : null, ref_id: s(r.ref_id) || null,
      attachments: atts.slice(0, 30).map(a => ({ filename: s(a.filename), mime_type: s(a.mime_type) || s(a.content_type), size: Number(a.size) || 0 }) as Attachment),
      risk: assessInboundRisk({ from_email: s(r.from_email), subject: s(r.subject), body: text }),
    })
  }
  for (const r of ((outs.data ?? []) as unknown) as Row[]) {
    messages.push({
      id: s(r.id), dir: 'out', at: s(r.created_at),
      from: s(r.from_email), to: s(r.to_email), cc: Array.isArray(r.cc) ? (r.cc as unknown[]).map(s) : [],
      subject: s(r.subject) || null, text: textOf(r).slice(0, 100_000),
      html: cleanInboundHtml(s(r.body_html)).html || null,
      kind: s(r.kind) || 'manual', status: s(r.status) || 'sent', error: s(r.error) || null,
      ref_type: isRefType(r.ref_type) ? r.ref_type : null, ref_id: s(r.ref_id) || null,
    })
  }
  messages.sort((a, b) => (a.at < b.at ? -1 : 1))
  return { messages, contacts: list }
}

// ── Records linked to addresses / messages ────────────────────────────────────
const PACK_LABEL: Record<string, string> = { cartons: 'Cartons', rfq: 'Packaging', repack: 'Repack', basket_mix: 'Food baskets' }

export async function relatedRecords(db: Db, emails: string[], refs: { type: RefType; id: string }[]): Promise<RelatedRecord[]> {
  const out = new Map<string, RelatedRecord>()
  const put = (r: RelatedRecord) => { const k = `${r.type}:${r.id}`; const had = out.get(k); if (!had || (had.via === 'email' && r.via === 'link')) out.set(k, r) }
  const idsOf = (...types: RefType[]) => refs.filter(r => types.includes(r.type)).map(r => r.id)
  const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v)
  const em = emails.filter(Boolean)
  const viaOf = (id: string, type: RefType): 'email' | 'link' => (refs.some(r => r.type === type && r.id === id) ? 'link' : 'email')
  const empty = Promise.resolve({ data: [] as Row[] })

  const leadIds = idsOf('buyer_request', 'supplier_offer').filter(uuid)
  const rfqIds = idsOf('rfq').filter(uuid)
  const packIds = idsOf('packaging').filter(uuid)
  const campIds = idsOf('campaign').filter(uuid)
  const orderIds = idsOf('partner_order').filter(uuid)
  const provIds = idsOf('provider').filter(uuid)

  const [leads, leadsById, rfqs, rfqsById, packs, packsById, provs, provsById, sends, orders] = await Promise.all([
    em.length ? db.from('tool_leads').select('id, tool, company, answers, created_at').in('tool', ['buyer_request', 'supplier_offer']).in('email', em).limit(50) : empty,
    leadIds.length ? db.from('tool_leads').select('id, tool, company, answers, created_at').in('id', leadIds) : empty,
    em.length ? db.from('rfq_requests').select('id, product_name, status, created_at').in('contact_email', em).limit(50) : empty,
    rfqIds.length ? db.from('rfq_requests').select('id, product_name, status, created_at').in('id', rfqIds) : empty,
    em.length ? db.from('packaging_plans').select('id, mode, status, input_data, created_at').in('input_data->>email', em).limit(50) : empty,
    packIds.length ? db.from('packaging_plans').select('id, mode, status, input_data, created_at').in('id', packIds) : empty,
    em.length ? db.from('provider_contacts').select('provider_id, providers(name_en, slug)').in('email', em).not('provider_id', 'is', null).limit(20) : empty,
    provIds.length ? db.from('providers').select('id, name_en, slug').in('id', provIds) : empty,
    em.length ? db.from('campaign_sends').select('campaign_id, created_at').in('email', em).eq('status', 'sent').limit(50) : empty,
    em.length || orderIds.length
      ? db.from('partner_orders').select('id, afp_ref, status, partner_id, product_slug, created_at, buyer_email')
        .or([em.length ? `buyer_email.in.(${em.map(e => `"${e}"`).join(',')})` : '', orderIds.length ? `id.in.(${orderIds.join(',')})` : ''].filter(Boolean).join(',')).limit(30)
      : empty,
  ])

  for (const r of [...((leads.data ?? []) as Row[]), ...((leadsById.data ?? []) as Row[])]) {
    const a = (r.answers ?? {}) as Row
    const id = s(r.id)
    if (s(r.tool) === 'buyer_request') put({ type: 'buyer_request', id, title: `${s(a.product) || '—'} · ${requestRef(id)}`, status: s(a._status) || 'new', at: s(r.created_at), path: `/dashboard/buyer-requests?open=${id}`, via: viaOf(id, 'buyer_request') })
    else put({ type: 'supplier_offer', id, title: `${s(a.product) || '—'}${s(r.company) ? ` — ${s(r.company)}` : ''} · ${offerRef(id)}`, status: s(a._status) || 'new', at: s(r.created_at), path: `/dashboard/supplier-offers?open=${id}`, via: viaOf(id, 'supplier_offer') })
  }
  for (const r of [...((rfqs.data ?? []) as Row[]), ...((rfqsById.data ?? []) as Row[])]) {
    const id = s(r.id)
    put({ type: 'rfq', id, title: s(r.product_name) || '—', status: s(r.status) || null, at: s(r.created_at), path: `/dashboard/rfq?open=${id}`, via: viaOf(id, 'rfq') })
  }
  for (const r of [...((packs.data ?? []) as Row[]), ...((packsById.data ?? []) as Row[])]) {
    const id = s(r.id); const inp = (r.input_data ?? {}) as Row
    put({ type: 'packaging', id, title: `${PACK_LABEL[s(r.mode)] ?? 'Packaging'}${s(inp.product_label) ? ` · ${s(inp.product_label)}` : ''}`, status: s(r.status) || null, at: s(r.created_at), path: `/dashboard/rfq?open=${id}`, via: viaOf(id, 'packaging') })
  }
  for (const r of (provs.data ?? []) as Row[]) {
    const p = (r.providers ?? null) as Row | null
    if (!p || !s(p.slug)) continue
    put({ type: 'provider', id: s(r.provider_id), title: s(p.name_en) || '—', path: `/providers/${s(p.slug)}`, via: 'email' })
  }
  for (const p of (provsById.data ?? []) as Row[]) {
    if (s(p.slug)) put({ type: 'provider', id: s(p.id), title: s(p.name_en) || '—', path: `/providers/${s(p.slug)}`, via: 'link' })
  }
  const campSent = new Map<string, string>()
  for (const r of (sends.data ?? []) as Row[]) { const id = s(r.campaign_id); if (id && (!campSent.has(id) || s(r.created_at) > campSent.get(id)!)) campSent.set(id, s(r.created_at)) }
  const allCamp = [...new Set([...campSent.keys(), ...campIds])]
  if (allCamp.length) {
    const { data } = await db.from('email_campaigns').select('id, name, subject, status').in('id', allCamp)
    for (const c of (data ?? []) as Row[]) {
      const id = s(c.id)
      put({ type: 'campaign', id, title: s(c.name) || s(c.subject) || '—', status: s(c.status) || null, at: campSent.get(id) ?? null, path: `/dashboard/campaigns/${id}`, via: viaOf(id, 'campaign') })
    }
  }
  for (const r of (orders.data ?? []) as Row[]) {
    const id = s(r.id)
    put({ type: 'partner_order', id, title: `${s(r.afp_ref) || 'Order'}${s(r.product_slug) ? ` · ${s(r.product_slug)}` : ''}`, status: s(r.status) || null, at: s(r.created_at), path: s(r.partner_id) ? `/dashboard/partners/${s(r.partner_id)}` : '/dashboard/partners', via: viaOf(id, 'partner_order') })
  }
  return [...out.values()].sort((a, b) => (a.via === b.via ? ((a.at ?? '') < (b.at ?? '') ? 1 : -1) : a.via === 'link' ? -1 : 1))
}

// ── Counters ──────────────────────────────────────────────────────────────────
export async function mailSummary(db: Db, setup: MailSetup) {
  const since = new Date(Date.now() - 7 * DAY).toISOString()
  const [unread, in7, out7] = await Promise.all([
    setup.state
      ? db.from('inbound_emails').select('id', { count: 'exact', head: true }).is('read_at', null).is('archived_at', null).not('from_email', 'ilike', '%@crate.ae')
      : Promise.resolve({ count: null }),
    db.from('inbound_emails').select('id', { count: 'exact', head: true }).gte('created_at', since).not('from_email', 'ilike', '%@crate.ae'),
    setup.outbound ? db.from('outbound_emails').select('id', { count: 'exact', head: true }).gte('created_at', since) : Promise.resolve({ count: null }),
  ])
  return { unread: unread.count ?? null, in7: in7.count ?? 0, out7: out7.count ?? null }
}

/** Who answered a campaign: inbound mail from a recipient after it was sent to them. */
export async function campaignReplies(db: Db, campaignId: string) {
  const { data: sends } = await db.from('campaign_sends').select('email, created_at').eq('campaign_id', campaignId).eq('status', 'sent').limit(1000)
  const first = new Map<string, string>()
  for (const r of (sends ?? []) as Row[]) {
    const e = cleanEmail(r.email); if (!e) continue
    const at = s(r.created_at)
    if (!first.has(e) || at < first.get(e)!) first.set(e, at)
  }
  const replies: Record<string, { count: number; last_at: string }> = {}
  const emails = [...first.keys()]
  const since = [...first.values()].sort()[0]
  for (let i = 0; i < emails.length; i += 150) {
    const { data } = await db.from('inbound_emails').select('from_email, created_at').in('from_email', emails.slice(i, i + 150)).gte('created_at', since).limit(1000)
    for (const r of (data ?? []) as Row[]) {
      const e = s(r.from_email); const at = s(r.created_at)
      if (!first.has(e) || at < first.get(e)!) continue
      const cur = replies[e] ?? { count: 0, last_at: at }
      cur.count++; if (at > cur.last_at) cur.last_at = at
      replies[e] = cur
    }
  }
  return replies
}

// ── State changes ─────────────────────────────────────────────────────────────
export async function markConversation(db: Db, contact: string, change: { read?: boolean; archived?: boolean }) {
  const now = new Date().toISOString()
  if (change.read === true) await db.from('inbound_emails').update({ read_at: now }).eq('from_email', contact).is('read_at', null)
  if (change.read === false) {
    const { data } = await db.from('inbound_emails').select('id').eq('from_email', contact).order('created_at', { ascending: false }).limit(1)
    if (data?.[0]) await db.from('inbound_emails').update({ read_at: null }).eq('id', data[0].id)
  }
  if (change.archived === true) await db.from('inbound_emails').update({ archived_at: now, read_at: now }).eq('from_email', contact).is('archived_at', null)
  if (change.archived === false) await db.from('inbound_emails').update({ archived_at: null }).eq('from_email', contact)
}

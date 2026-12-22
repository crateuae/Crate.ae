/**
 * /api/admin/mail — the unified Mail behind /dashboard/mail and the mail panel in each section.
 * Admin-only (src/proxy.ts gates every /api/admin path).
 *
 * GET  ?folder=inbox|unread|sent|all|archived&q=      → conversations + folder counts
 * GET  ?contact=<email>&ref=<type>:<id>               → one thread (messages oldest→newest) + linked records
 * GET  ?summary=1                                     → { unread, in7, out7 } for the sidebar / CRM
 * GET  ?campaign=<id>                                 → recipients of a campaign who replied
 * POST { from, to, cc?, subject, text, signature?, reply_to_id?, ref_type?, ref_id? } → send + log
 * PATCH { contact, read?, archived? }                 → read / archive state of a conversation
 */
import { NextRequest, NextResponse } from 'next/server'
import { adminClient } from '@/lib/supabase/admin'
import { cleanEmail } from '@/lib/email/normalize'
import { fillMissingBodies } from '@/lib/email/inbound-body'
import { sendMail, textToHtml } from '@/lib/email/send'
import { cleanOutboundHtml, htmlToPlain, wrapOutbound } from '@/lib/mail/html'
import { MAILBOXES, SIGNATURE, isRefType, signatureHtml, signatureText, type Folder, type RefType } from '@/lib/mail/model'
import { campaignReplies, getThread, listConversations, mailSetup, mailSummary, markConversation, relatedRecords } from '@/lib/mail/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const FOLDERS: Folder[] = ['inbox', 'unread', 'sent', 'all', 'archived']

function parseRef(v: string | null): { type: RefType; id: string } | null {
  if (!v) return null
  const i = v.indexOf(':')
  const type = v.slice(0, i); const id = v.slice(i + 1).trim()
  return i > 0 && isRefType(type) && /^[\w-]{1,64}$/.test(id) ? { type, id } : null
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const db = adminClient()
  const setup = await mailSetup(db)

  if (p.get('summary')) return NextResponse.json({ ...(await mailSummary(db, setup)), setup })

  const campaign = p.get('campaign')
  if (campaign) return NextResponse.json({ replies: /^[\w-]{1,64}$/.test(campaign) ? await campaignReplies(db, campaign) : {} })

  const contact = cleanEmail(p.get('contact'))
  const ref = parseRef(p.get('ref'))
  if (contact || ref) {
    const { messages, contacts } = await getThread(db, setup, { contact, ref })
    const refs = [...(ref ? [ref] : []), ...messages.filter(m => m.ref_type && m.ref_id).map(m => ({ type: m.ref_type as RefType, id: m.ref_id as string }))]
    const related = await relatedRecords(db, contacts.length ? contacts : contact ? [contact] : [], refs)
    return NextResponse.json({ messages, contacts, related, setup })
  }

  // Mail that came in through the old Resend route may still be missing its body; fill a few.
  try { await fillMissingBodies(db, 5, 4000) } catch { /* never block the list */ }
  const folder = (FOLDERS as string[]).includes(p.get('folder') ?? '') ? (p.get('folder') as Folder) : 'inbox'
  const { conversations, counts } = await listConversations(db, setup, { folder, q: p.get('q') ?? '' })
  return NextResponse.json({ conversations, counts, setup })
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>
  const from = cleanEmail(b.from) ?? MAILBOXES[0]
  if (!(MAILBOXES as readonly string[]).includes(from)) return NextResponse.json({ error: 'bad_sender' }, { status: 400 })
  const split = (v: unknown) => String(v ?? '').split(/[\s,;]+/).map(cleanEmail).filter((x): x is string => !!x)
  const to = split(b.to)
  const cc = split(b.cc)
  const subject = String(b.subject ?? '').trim()
  // Formatted body (dashboard editor) → cleaned HTML + derived text; or a plain-text body.
  const bodyHtml = typeof b.html === 'string' && b.html.trim() ? cleanOutboundHtml(b.html) : ''
  const body = bodyHtml ? htmlToPlain(bodyHtml).trim() : String(b.text ?? '').trim()
  if (!to.length) return NextResponse.json({ error: 'no_recipient' }, { status: 400 })
  if (!subject || !body) return NextResponse.json({ error: 'subject_and_text_required' }, { status: 400 })
  if (to.length + cc.length > 10) return NextResponse.json({ error: 'too_many_recipients' }, { status: 400 })

  const db = adminClient()
  const refType = isRefType(b.ref_type) ? b.ref_type : null
  const refId = refType && typeof b.ref_id === 'string' && /^[\w-]{1,64}$/.test(b.ref_id) ? b.ref_id : null
  let replyToId: string | null = null
  const headers: Record<string, string> = {}
  if (typeof b.reply_to_id === 'string' && /^[0-9a-f-]{36}$/i.test(b.reply_to_id)) {
    const { data } = await db.from('inbound_emails').select('id, raw').eq('id', b.reply_to_id).maybeSingle()
    if (data) {
      replyToId = data.id as string
      const mid = String(((data.raw ?? {}) as Record<string, unknown>).message_id ?? '').trim()
      if (/^<[^<>\s]{3,300}>$/.test(mid)) { headers['In-Reply-To'] = mid; headers['References'] = mid }
    }
  }

  const signed = b.signature !== false
  const text = signed ? `${body}\n\n${signatureText(from)}` : body
  const html = bodyHtml
    ? wrapOutbound(bodyHtml, signed ? signatureHtml(from) : '')
    : (signed ? textToHtml(body) + signatureHtml(from) : textToHtml(body))
  const r = await sendMail({
    from, fromName: `${SIGNATURE.name} | ${SIGNATURE.company}`, to, cc, subject, text, html,
    headers: Object.keys(headers).length ? headers : undefined,
    kind: 'manual', refType, refId: refId ?? null, inReplyTo: replyToId,
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 })
  // Answering a conversation reads it.
  await markConversation(db, to[0], { read: true }).catch(() => {})
  return NextResponse.json({ ok: true, logged: !!r.logId })
}

export async function PATCH(req: NextRequest) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>
  const contact = cleanEmail(b.contact)
  if (!contact) return NextResponse.json({ error: 'contact required' }, { status: 400 })
  const db = adminClient()
  const setup = await mailSetup(db)
  if (!setup.state) return NextResponse.json({ error: 'run supabase/mail_unified.sql first' }, { status: 409 })
  await markConversation(db, contact, {
    read: typeof b.read === 'boolean' ? b.read : undefined,
    archived: typeof b.archived === 'boolean' ? b.archived : undefined,
  })
  return NextResponse.json({ ok: true })
}

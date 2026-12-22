/**
 * POST /api/webhooks/email-worker
 * Receives parsed inbound mail from the Cloudflare Email Worker (workers/email-inbound).
 * Mail for uae@crate.ae / info@crate.ae goes Cloudflare Email Routing → the Worker,
 * which forwards it to crateuae@gmail.com and posts a copy here so it is logged in
 * `inbound_emails` (shown in the CRM dashboard) with the FULL text and HTML.
 *
 * No forwarding here — the Worker already delivered the mail to Gmail.
 *
 * Security: HMAC-SHA256 over `${t}.${body}`, header `x-crate-signature: t=<unix seconds>,v1=<hex>`.
 * 5-minute replay window. Fails closed.
 * Key: EMAIL_WORKER_SECRET if set; otherwise derived one-way from SUPABASE_SERVICE_ROLE_KEY as
 * hex(HMAC-SHA256(key=service_role, "crate-email-worker/v1")) — so no extra Vercel variable is needed
 * and the Worker never holds the service-role key. Rotating the service-role key means re-running
 * `wrangler secret put EMAIL_WORKER_SECRET` with the new derived value.
 */
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'node:crypto'
import { adminClient } from '@/lib/supabase/admin'
import { cleanEmail } from '@/lib/email/normalize'
import { htmlToText } from '@/lib/security/inbound-risk'

const MAX_BODY = 2_000_000 // bytes of JSON accepted (the Worker trims bodies well below this)

function workerSecret(): string | null {
  if (process.env.EMAIL_WORKER_SECRET) return process.env.EMAIL_WORKER_SECRET
  const parent = process.env.SUPABASE_SERVICE_ROLE_KEY
  return parent ? crypto.createHmac('sha256', parent).update('crate-email-worker/v1').digest('hex') : null
}

function verify(body: string, header: string | null): boolean {
  const secret = workerSecret()
  if (!secret || !header) return false
  const parts = Object.fromEntries(header.split(',').map(p => p.trim().split('=') as [string, string]))
  const t = Number(parts.t)
  const sig = parts.v1
  if (!Number.isFinite(t) || !sig || Math.abs(Date.now() / 1000 - t) > 300) return false
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')
  if (sig.length !== expected.length) return false
  try { return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex')) } catch { return false }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

export async function POST(req: NextRequest) {
  const body = await req.text()
  if (body.length > MAX_BODY) return NextResponse.json({ error: 'too large' }, { status: 413 })
  if (!verify(body, req.headers.get('x-crate-signature'))) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 })
  }

  let d: Record<string, unknown>
  try { d = JSON.parse(body) } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }) }

  // Header From (what the person sees); fall back to the SMTP envelope sender.
  const from = cleanEmail(d.from) ?? cleanEmail(d.envelope_from) ?? (str(d.from, 320) || null)
  const to = cleanEmail(d.to) ?? (str(d.to, 320) || null)
  const subject = str(d.subject, 998) || null
  const html = str(d.html, 600_000) || null
  let text = str(d.text, 300_000)
  if (!text.trim() && html) text = htmlToText(html)
  const messageId = str(d.message_id, 500)

  const supabase = adminClient()

  // Idempotent: the Worker may retry; one row per Message-ID.
  if (messageId) {
    const { data: dup } = await supabase.from('inbound_emails').select('id').eq('raw->>message_id', messageId).limit(1).maybeSingle()
    if (dup) return NextResponse.json({ ok: true, duplicate: true })
  }

  let providerId: string | null = null
  if (from && from.includes('@')) {
    const { data: c } = await supabase.from('provider_contacts').select('provider_id').eq('email', from).limit(1).maybeSingle()
    providerId = (c?.provider_id as string) ?? null
  }

  // NB: `raw` must not carry an `id`/`email_id` key — lib/email/inbound-body reads those as a Resend id.
  const raw = {
    source: 'cloudflare-email-worker',
    message_id: messageId || null,
    in_reply_to: str(d.in_reply_to, 500) || null,
    envelope_from: str(d.envelope_from, 320) || null,
    from_name: str(d.from_name, 200) || null,
    reply_to: str(d.reply_to, 320) || null,
    cc: Array.isArray(d.cc) ? d.cc.slice(0, 20).map(x => str(x, 320)) : [],
    date: str(d.date, 100) || null,
    attachments: Array.isArray(d.attachments)
      ? d.attachments.slice(0, 30).map(a => ({
          filename: str((a as Record<string, unknown>)?.filename, 200),
          mime_type: str((a as Record<string, unknown>)?.mime_type, 100),
          size: Number((a as Record<string, unknown>)?.size) || 0,
        }))
      : [],
    forwarded_to: str(d.forwarded_to, 320) || null,
    forward_error: str(d.forward_error, 300) || null,
    size: Number(d.size) || null,
  }

  const { error } = await supabase.from('inbound_emails').insert({
    from_email: from, to_email: to, subject,
    body_text: text || null, body_html: html, provider_id: providerId, raw,
  })
  if (error) {
    console.error('[email-worker] insert:', error.message)
    return NextResponse.json({ error: 'store failed' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

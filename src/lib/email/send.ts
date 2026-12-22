/**
 * The one way the platform sends an email to a person. Sends through Resend and logs the message
 * in `outbound_emails`, so it appears in /dashboard/mail next to the replies, and in the mail panel
 * of the record it is about (refType / refId).
 *
 * Not logged here: bulk campaign sends (campaign_sends holds those) and admin notifications to the
 * owner (lib/email/notify-admin — internal). Logging is best-effort: a missing table never blocks a send.
 * Server-only.
 */
import { Resend } from 'resend'
import { adminClient } from '@/lib/supabase/admin'
import { cleanEmail } from '@/lib/email/normalize'
import { htmlToText } from '@/lib/security/inbound-risk'
import type { RefType } from '@/lib/mail/model'

export const DEFAULT_FROM = process.env.RESEND_FROM_EMAIL ?? 'uae@crate.ae'

export interface SendMailInput {
  /** Sender address on crate.ae. Default RESEND_FROM_EMAIL (uae@crate.ae). */
  from?: string
  /** Display name. Default "Crate". */
  fromName?: string
  to: string | string[]
  cc?: string[]
  /** Default: the sender address, so replies reach the same mailbox. */
  replyTo?: string
  subject: string
  html?: string
  /** Plain-text part. Derived from html when omitted. */
  text?: string
  headers?: Record<string, string>
  /** What produced it — see KIND_LABEL in lib/mail/model. */
  kind: string
  refType?: RefType | null
  refId?: string | null
  /** inbound_emails.id this message answers. */
  inReplyTo?: string | null
}

export type SendMailResult =
  | { ok: true; resendId: string | null; logId: string | null }
  | { ok: false; error: string; logId?: string | null }

const list = (v: string[] | undefined) => (v ?? []).map(cleanEmail).filter((x): x is string => !!x)

export async function sendMail(m: SendMailInput): Promise<SendMailResult> {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: 'email_not_configured' }
  const from = cleanEmail(m.from) ?? DEFAULT_FROM
  if (!/@crate\.ae$/.test(from)) return { ok: false, error: 'bad_sender' }
  const to = list(Array.isArray(m.to) ? m.to : [m.to])
  if (!to.length) return { ok: false, error: 'no_recipient' }
  const cc = list(m.cc).filter(e => !to.includes(e))
  const text = (m.text ?? (m.html ? htmlToText(m.html) : '')).trim()
  const subject = m.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 300)

  let resendId: string | null = null
  let error: string | null = null
  try {
    const r = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `${m.fromName ?? 'Crate'} <${from}>`,
      to,
      ...(cc.length ? { cc } : {}),
      replyTo: cleanEmail(m.replyTo) ?? from,
      subject,
      text,
      ...(m.html ? { html: m.html } : {}),
      ...(m.headers ? { headers: m.headers } : {}),
    })
    if (r.error) error = r.error.message
    else resendId = r.data?.id ?? null
  } catch (e) {
    error = e instanceof Error ? e.message : 'send_failed'
  }

  // Log it (also when it failed, so a failed send is visible). One row per message: the first
  // recipient is the conversation it belongs to; any others are kept in cc.
  let logId: string | null = null
  try {
    const { data } = await adminClient().from('outbound_emails').insert({
      from_email: from,
      to_email: to[0],
      cc: [...to.slice(1), ...cc],
      subject,
      body_text: text.slice(0, 300_000),
      body_html: m.html ? m.html.slice(0, 600_000) : null,
      kind: m.kind,
      ref_type: m.refType ?? null,
      ref_id: m.refId ?? null,
      in_reply_to: m.inReplyTo ?? null,
      resend_id: resendId,
      status: error ? 'failed' : 'sent',
      error,
    }).select('id').single()
    logId = (data?.id as string) ?? null
  } catch { /* table not created yet — sending still works */ }

  return error ? { ok: false, error, logId } : { ok: true, resendId, logId }
}

/** Plain text → simple HTML that keeps line breaks and follows the text direction. */
export function textToHtml(text: string): string {
  const esc = text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
  return `<div dir="auto" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#1f2430;white-space:pre-wrap">${esc}</div>`
}

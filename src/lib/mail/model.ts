/**
 * Unified Mail — shared types, labels and links (safe for client and server).
 *
 * A "conversation" is everything exchanged with one outside address: mail that came in from it
 * (inbound_emails) and mail we sent to it (outbound_emails). A message can also be linked to a
 * record (ref_type / ref_id): the request, offer or order it is about. The Mail page and the mail
 * panel embedded in each section read the same data through /api/admin/mail.
 */

/** Crate's own mailboxes (Cloudflare Email Routing → Worker → Gmail + inbound_emails). */
export const MAILBOXES = ['uae@crate.ae', 'info@crate.ae'] as const
export const isOwnAddress = (e: string | null | undefined) => !!e && /@crate\.ae$/i.test(e.trim())

export type RefType = 'buyer_request' | 'supplier_offer' | 'rfq' | 'packaging' | 'campaign' | 'provider' | 'partner_order'
export const REF_TYPES: RefType[] = ['buyer_request', 'supplier_offer', 'rfq', 'packaging', 'campaign', 'provider', 'partner_order']
export const isRefType = (v: unknown): v is RefType => typeof v === 'string' && (REF_TYPES as string[]).includes(v)

export const REF_META: Record<RefType, { ar: string; en: string; tone: string }> = {
  buyer_request:  { ar: 'طلب مشترٍ',      en: 'Buyer request',  tone: 'bg-orange-50 text-orange-700 border-orange-200' },
  supplier_offer: { ar: 'عرض مورّد',      en: 'Supplier offer', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rfq:            { ar: 'طلب تواصل',      en: 'Contact request', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  packaging:      { ar: 'طلب تغليف',      en: 'Packaging request', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  campaign:       { ar: 'حملة',           en: 'Campaign',       tone: 'bg-violet-50 text-violet-700 border-violet-200' },
  provider:       { ar: 'مورّد في الدليل', en: 'Directory supplier', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  partner_order:  { ar: 'طلب ملصقات',     en: 'Label order',    tone: 'bg-rose-50 text-rose-700 border-rose-200' },
}

/** What produced an outgoing message. Anything not "manual" was sent by the platform itself. */
export const KIND_LABEL: Record<string, { ar: string; en: string }> = {
  manual:         { ar: 'يدوي',               en: 'Manual' },
  rfq_reply:      { ar: 'ردّ على طلب',         en: 'Request reply' },
  basket_reply:   { ar: 'ردّ على طلب سلة',     en: 'Basket reply' },
  docs_request:   { ar: 'طلب مستندات (تلقائي)', en: 'Documents request (auto)' },
  buyer_receipt:  { ar: 'إيصال طلب (تلقائي)',   en: 'Request receipt (auto)' },
  order_update:   { ar: 'تحديث طلب (تلقائي)',   en: 'Order update (auto)' },
  tool_result:    { ar: 'نتيجة أداة (تلقائي)',  en: 'Tool result (auto)' },
}

export interface Attachment { filename: string; mime_type: string; size: number }
export type RiskLevel = 'high' | 'medium' | 'low'

export interface MailMessage {
  id: string
  dir: 'in' | 'out'
  at: string
  from: string
  from_name?: string | null
  to: string
  cc: string[]
  subject: string | null
  text: string
  /** Cleaned HTML (server-side sanitised) — render ONLY through SafeHtmlFrame. */
  html?: string | null
  /** Remote images in html, blocked until the admin chooses to show them. */
  remote_images?: number
  kind?: string
  status?: string
  error?: string | null
  read?: boolean
  ref_type?: RefType | null
  ref_id?: string | null
  attachments?: Attachment[]
  risk?: { level: RiskLevel; reasons: string[] }
}

export interface Conversation {
  contact: string
  name: string | null
  last_at: string
  last_dir: 'in' | 'out'
  subject: string | null
  snippet: string
  count: number
  inbound: number
  outbound: number
  unread: number
  archived: boolean
  mailbox: string | null
  risk: RiskLevel
  refs: { type: RefType; id: string }[]
}

export interface RelatedRecord {
  type: RefType
  id: string
  title: string
  status?: string | null
  at?: string | null
  /** Dashboard path without the locale prefix, e.g. /dashboard/buyer-requests?open=<id>. */
  path: string
  /** "email": same address as the conversation · "link": a message was sent about this record. */
  via: 'email' | 'link'
}

export interface MailSetup { outbound: boolean; state: boolean }
export type Folder = 'inbox' | 'unread' | 'sent' | 'all' | 'archived'
export const FOLDERS: { key: Folder; ar: string; en: string }[] = [
  { key: 'inbox', ar: 'الوارد', en: 'Inbox' },
  { key: 'unread', ar: 'غير مقروء', en: 'Unread' },
  { key: 'sent', ar: 'المرسل', en: 'Sent' },
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'archived', ar: 'المؤرشف', en: 'Archived' },
]

/** Link into the Mail page for one address (optionally composing about a record). */
export function mailHref(locale: string, contact: string | null | undefined, ref?: { type: RefType; id: string }) {
  const p = new URLSearchParams()
  if (contact) p.set('c', contact)
  if (ref) p.set('ref', `${ref.type}:${ref.id}`)
  return `/${locale}/dashboard/mail${p.toString() ? `?${p}` : ''}`
}

// ── Signature ─────────────────────────────────────────────────────────────────
// One identity for every person-directed email (dashboard Mail, replies, Gmail "Send mail as").
export const SIGNATURE = {
  name: 'Eng. Malik Altubji',
  company: 'Crate',
  tagline: 'Import & Supply Platform',
  areas: 'Import · Trade · Packaging',
  country: 'United Arab Emirates',
  web: 'www.crate.ae',
  logo: 'https://www.crate.ae/email/crate-mark.png',
}

/** Plain-text signature (text/plain part, and clients that block HTML). */
export function signatureText(from: string) {
  const s = SIGNATURE
  return ['--', s.name, `${s.company} | ${s.tagline}`, s.country, '', `Email: ${from}`, `Web: ${s.web}`].join('\n')
}

/**
 * HTML signature — tables + inline styles only (Gmail/Outlook/Apple Mail safe), no web fonts,
 * PNG logo (Gmail does not show SVG). Reads fine with images blocked (alt text + text-only layout).
 */
export function signatureHtml(from: string) {
  const s = SIGNATURE
  const esc = (v: string) => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
  const f = esc(from)
  const font = 'font-family:Arial,Helvetica,sans-serif;'
  const row = (label: string, value: string, href: string) =>
    `<tr><td style="${font}font-size:12px;color:#9a9da6;padding:1px 10px 1px 0;white-space:nowrap">${label}</td>` +
    `<td style="${font}font-size:12px;padding:1px 0"><a href="${href}" style="color:#1f2430;text-decoration:none">${value}</a></td></tr>`
  return `<table role="presentation" dir="ltr" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;border-collapse:collapse">
<tr>
<td valign="top" style="padding:2px 14px 0 0"><a href="https://${s.web}" style="text-decoration:none"><img src="${s.logo}" width="48" height="48" alt="Crate" style="display:block;border:0;border-radius:12px"></a></td>
<td valign="top" style="border-left:2px solid #f97316;padding:0 0 0 14px">
<div style="${font}font-size:16px;line-height:1.3;color:#1f2430">${esc(s.name)}</div>
<div style="${font}font-size:13px;line-height:1.5;color:#f97316">${esc(s.company)} <span style="color:#c9cbd1">|</span> <span style="color:#5b5f6b">${esc(s.tagline)}</span></div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;border-collapse:collapse">
${row('Email', f, `mailto:${f}`)}
${row('Web', s.web, `https://${s.web}`)}
</table>
<div style="${font}font-size:11px;line-height:1.6;color:#9a9da6;margin-top:6px">${esc(s.areas)} &nbsp;·&nbsp; ${esc(s.country)}</div>
</td>
</tr>
</table>`
}

// ── Phishing / scam warnings (shared with the CRM) ─────────────────────────────
export const RISK_LABEL: Record<RiskLevel, { ar: string; en: string; badge: string; dot: string }> = {
  high:   { ar: 'مشبوه', en: 'Suspicious', badge: 'bg-red-100 text-red-700', dot: 'bg-red-500' },
  medium: { ar: 'انتبه', en: 'Caution', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
  low:    { ar: 'يبدو سليماً', en: 'Looks clean', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-400' },
}
export const REASON_LABEL: Record<string, { ar: string; en: string }> = {
  risky_tld: { ar: 'نطاق TLD مشبوه', en: 'Suspicious TLD' },
  unusual_domain: { ar: 'اسم نطاق غير معتاد', en: 'Unusual domain' },
  lure_salary: { ar: 'طُعم رواتب', en: 'Salary bait' },
  lure_invoice: { ar: 'طُعم فواتير/دفع', en: 'Invoice/payment bait' },
  lure_verify: { ar: 'طلب تحقّق/تحديث بيانات', en: 'Asks to verify/update details' },
  lure_credentials: { ar: 'يذكر كلمة مرور/دخول', en: 'Mentions password/login' },
  lure_urgency: { ar: 'إلحاح/تهديد', en: 'Urgency/threat' },
  lure_money: { ar: 'تحويل مالي/بطاقات', en: 'Money transfer/gift cards' },
  lure_click: { ar: 'حثّ على النقر/فتح مرفق', en: 'Pushes click/open attachment' },
  ip_url: { ar: 'رابط بعنوان IP', en: 'Raw IP link' },
  short_url: { ar: 'رابط مختصر', en: 'Shortened link' },
  brand_spoof: { ar: 'يستخدم اسم Crate من نطاق خارجي', en: 'Uses "Crate" from an external domain' },
  lure_vendor: { ar: 'دعوة تسجيل مورّد (احتيال رسوم التسجيل)', en: 'Vendor registration invite (fee scam)' },
  brand_impersonation: { ar: 'ينتحل اسم جهة إماراتية من نطاق غير رسمي', en: 'Uses a UAE organisation name from a non-official domain' },
  generic_rfq: { ar: 'طلب تسعير عام بلا تفاصيل', en: 'Generic quote request, no details' },
}

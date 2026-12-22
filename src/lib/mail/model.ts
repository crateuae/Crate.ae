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

/** The professional signature under every manual message. */
export function signatureText(from: string) {
  return ['Eng. Malik Altubji', 'Crate | Import & Supply Platform', 'United Arab Emirates', '━━━━━━━━━━━━━━━━━━', 'WhatsApp: +971543000415', `Email: ${from}`, 'Web: www.crate.ae'].join('\n')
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

'use client'
/**
 * One conversation — the messages exchanged with an address and/or about a record — with a reply
 * box. Used full-size on /dashboard/mail and compact inside each section (buyer requests, supplier
 * offers, the requests inbox), so every section shows and sends mail the same way, from one place.
 * Bodies are shown as plain text only: no remote HTML is ever rendered (see lib/security/inbound-risk).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, Send, Paperclip, ArrowDownLeft, ArrowUpRight, ShieldAlert, AlertTriangle, ChevronDown, ChevronUp, ExternalLink, PenLine, X, Link2, Mail, Image as ImageIcon } from 'lucide-react'
import SafeHtmlFrame from './SafeHtmlFrame'
import MailEditor, { textToEditorHtml } from './MailEditor'
import {
  MAILBOXES, KIND_LABEL, REF_META, RISK_LABEL, REASON_LABEL, mailHref, signatureHtml,
  type MailMessage, type MailSetup, type RefType, type RelatedRecord,
} from '@/lib/mail/model'

export interface ThreadData { messages: MailMessage[]; contacts: string[]; related: RelatedRecord[]; setup: MailSetup }

interface Props {
  isAr: boolean
  locale: string
  /** The outside address. Optional when refType/refId is given. */
  contact?: string | null
  /** The record this panel belongs to: its messages are shown, and new mail is linked to it. */
  refType?: RefType
  refId?: string
  /** Compact = embedded in a section card: last messages only, reply box behind a button. */
  compact?: boolean
  defaultSubject?: string
  /** Pre-filled body for a new message (e.g. a template). */
  defaultText?: string
  onSent?: () => void
  onData?: (d: ThreadData) => void
  reloadKey?: number
}

const fmt = (iso: string, isAr: boolean) => new Date(iso).toLocaleString(isAr ? 'ar-AE' : 'en-AE', { dateStyle: 'medium', timeStyle: 'short' })
const kb = (n: number) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export default function MailThread(p: Props) {
  const { isAr, locale, compact } = p
  const [d, setD] = useState<ThreadData | null>(null)
  const [loading, setLoading] = useState(false)
  const [showAll, setShowAll] = useState(!compact)
  const [composing, setComposing] = useState(!compact)
  const onData = useRef(p.onData); onData.current = p.onData
  const hasTarget = !!p.contact || !!(p.refType && p.refId)

  const load = useCallback(async () => {
    if (!hasTarget) { setD({ messages: [], contacts: [], related: [], setup: { outbound: true, state: true } }); return }
    setLoading(true)
    const qs = new URLSearchParams()
    if (p.contact) qs.set('contact', p.contact)
    if (p.refType && p.refId) qs.set('ref', `${p.refType}:${p.refId}`)
    try {
      const r = await fetch(`/api/admin/mail?${qs}`, { cache: 'no-store' })
      const j = await r.json().catch(() => null)
      if (r.ok && j) { setD(j); onData.current?.(j) }
    } finally { setLoading(false) }
  }, [hasTarget, p.contact, p.refType, p.refId])
  useEffect(() => { load() }, [load, p.reloadKey])

  const msgs = d?.messages ?? []
  const lastIn = useMemo(() => [...msgs].reverse().find(m => m.dir === 'in'), [msgs])
  const lastOut = useMemo(() => [...msgs].reverse().find(m => m.dir === 'out'), [msgs])
  const last = msgs[msgs.length - 1]
  const shown = showAll ? msgs : msgs.slice(-3)
  const to0 = p.contact ?? (d?.contacts.length === 1 ? d.contacts[0] : '')
  const from0 = lastIn && (MAILBOXES as readonly string[]).includes(lastIn.to) ? lastIn.to : (lastOut?.from && (MAILBOXES as readonly string[]).includes(lastOut.from) ? lastOut.from : MAILBOXES[0])
  const subject0 = last?.subject ? (/^re:/i.test(last.subject) ? last.subject : `Re: ${last.subject}`) : (p.defaultSubject ?? '')
  const otherRelated = (d?.related ?? []).filter(r => !(r.type === p.refType && r.id === p.refId))

  return (
    <div className="space-y-3 min-w-0">
      {compact && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-400 uppercase tracking-wider"><Mail className="w-3.5 h-3.5" />{isAr ? 'البريد' : 'Mail'} {d ? `(${msgs.length})` : ''}</span>
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-300" />}
          {(p.contact || d?.contacts[0]) && (
            <Link href={mailHref(locale, p.contact ?? d?.contacts[0], p.refType && p.refId ? { type: p.refType, id: p.refId } : undefined)}
              className="ms-auto inline-flex items-center gap-1 text-[11px] text-orange-600 hover:text-orange-700">
              {isAr ? 'فتح في البريد' : 'Open in Mail'}<ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>
      )}

      {d && !d.setup.outbound && (
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {isAr ? 'سجل المرسل غير مفعّل بعد: شغّل ملف supabase/mail_unified.sql في Supabase.' : 'The sent log is not set up yet: run supabase/mail_unified.sql in Supabase.'}
        </p>
      )}

      {!loading && d && msgs.length === 0 && (
        <p className="text-xs text-slate-400">{hasTarget ? (isAr ? 'لا رسائل بعد.' : 'No messages yet.') : (isAr ? 'لا بريد لهذا السجل — اكتب العنوان لإرسال رسالة.' : 'No email on this record — type an address to send one.')}</p>
      )}

      {compact && msgs.length > 3 && (
        <button type="button" onClick={() => setShowAll(v => !v)} className="text-[11px] text-slate-500 hover:text-slate-800 inline-flex items-center gap-1">
          {showAll ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {showAll ? (isAr ? 'إخفاء الأقدم' : 'Hide older') : (isAr ? `عرض كل الرسائل (${msgs.length})` : `Show all ${msgs.length} messages`)}
        </button>
      )}

      <div className="space-y-2">
        {shown.map((m, i) => <MessageCard key={`${m.dir}-${m.id}`} m={m} isAr={isAr} compact={!!compact} initiallyOpen={!compact || i === shown.length - 1} />)}
      </div>

      {otherRelated.length > 0 && compact && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-slate-400 inline-flex items-center gap-1"><Link2 className="w-3 h-3" />{isAr ? 'مرتبط أيضاً:' : 'Also linked:'}</span>
          {otherRelated.slice(0, 6).map(r => (
            <Link key={`${r.type}:${r.id}`} href={`/${locale}${r.path}`} className={`max-w-full truncate text-[10px] px-2 py-0.5 rounded-full border ${REF_META[r.type].tone} hover:opacity-80`}>
              {isAr ? REF_META[r.type].ar : REF_META[r.type].en}: {r.title}
            </Link>
          ))}
        </div>
      )}

      {composing ? (
        <Composer
          key={`${to0}|${subject0}|${lastIn?.id ?? ''}`}
          isAr={isAr} from0={from0} to0={to0} subject0={subject0} text0={p.defaultText ?? ''}
          replyToId={lastIn && lastIn.from === to0 ? lastIn.id : null}
          refType={p.refType} refId={p.refId}
          onCancel={compact ? () => setComposing(false) : undefined}
          onSent={() => { load(); p.onSent?.(); if (compact) setComposing(false) }}
        />
      ) : (
        <button type="button" onClick={() => setComposing(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-orange-200 text-orange-700 text-xs font-bold hover:bg-orange-50">
          <PenLine className="w-3.5 h-3.5" />{msgs.length ? (isAr ? 'ردّ بالبريد' : 'Reply by email') : (isAr ? 'رسالة بريد جديدة' : 'New email')}
        </button>
      )}
    </div>
  )
}

function MessageCard({ m, isAr, compact, initiallyOpen }: { m: MailMessage; isAr: boolean; compact: boolean; initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen)
  const [full, setFull] = useState(!compact)
  const inbound = m.dir === 'in'
  const risk = inbound && m.risk && m.risk.level !== 'low' ? m.risk : null
  const kind = !inbound && m.kind && m.kind !== 'manual' ? KIND_LABEL[m.kind] : null
  const long = m.text.length > 900
  const hasHtml = !!m.html
  // Formatted by default; plain text first when the message looks like phishing.
  const [view, setView] = useState<'html' | 'text'>(hasHtml && m.risk?.level !== 'high' ? 'html' : 'text')
  const [images, setImages] = useState(false)

  return (
    <div className={`min-w-0 rounded-2xl border ${inbound ? 'bg-white border-slate-200' : 'bg-orange-50/40 border-orange-100'} ${inbound && m.read === false ? 'ring-1 ring-orange-300' : ''}`}>
      <button type="button" onClick={() => setOpen(v => !v)} className="w-full text-start px-3.5 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        {inbound ? <ArrowDownLeft className="w-3.5 h-3.5 text-sky-600 shrink-0" /> : <ArrowUpRight className="w-3.5 h-3.5 text-orange-600 shrink-0" />}
        <span className="min-w-0 break-all text-[11px] font-bold text-slate-700" dir="ltr">{inbound ? (m.from_name ? `${m.from_name} <${m.from}>` : m.from) : m.from}</span>
        <span className="min-w-0 break-all text-[11px] text-slate-400" dir="ltr">→ {m.to}{m.cc.length ? ` +${m.cc.length}` : ''}</span>
        {kind && <span className="whitespace-nowrap text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">{isAr ? kind.ar : kind.en}</span>}
        {m.status === 'failed' && <span className="whitespace-nowrap text-[10px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-700" title={m.error ?? ''}>{isAr ? 'فشل الإرسال' : 'Failed'}</span>}
        {risk && <span className={`whitespace-nowrap text-[10px] px-1.5 py-0.5 rounded-full ${RISK_LABEL[risk.level].badge}`}>{isAr ? RISK_LABEL[risk.level].ar : RISK_LABEL[risk.level].en}</span>}
        <span className="ms-auto text-[10px] text-slate-400 whitespace-nowrap">{fmt(m.at, isAr)}</span>
        <span className="basis-full min-w-0 break-words text-[13px] font-bold text-slate-900" dir="auto">{m.subject || (isAr ? '(بلا موضوع)' : '(no subject)')}</span>
      </button>
      {open && (
        <div className="px-3.5 pb-3 space-y-2">
          {risk && (
            <div className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-[11px] text-red-700 space-y-1.5">
              {risk.level === 'high' && <div className="flex items-start gap-1.5 break-words"><ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />{isAr ? 'مؤشّرات تصيّد — لا تفتح المرفقات أو الروابط، ولا تدفع أي رسوم.' : 'Phishing signals — do not open attachments or links, and pay no fees.'}</div>}
              <div className="flex flex-wrap gap-1">
                {risk.reasons.map(k => <span key={k} className="inline-flex items-center gap-1 bg-white border border-red-100 rounded-full px-2 py-0.5 text-[10px]"><AlertTriangle className="w-2.5 h-2.5 text-amber-500" />{REASON_LABEL[k] ? (isAr ? REASON_LABEL[k].ar : REASON_LABEL[k].en) : k}</span>)}
              </div>
            </div>
          )}
          {hasHtml && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-[10px]">
                <button type="button" onClick={() => setView('html')} className={`px-2 py-0.5 ${view === 'html' ? 'bg-orange-500 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}>{isAr ? 'منسّق' : 'Formatted'}</button>
                <button type="button" onClick={() => setView('text')} className={`px-2 py-0.5 ${view === 'text' ? 'bg-orange-500 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}>{isAr ? 'نص فقط' : 'Plain text'}</button>
              </span>
              {view === 'html' && !!m.remote_images && !images && (
                <button type="button" onClick={() => setImages(true)} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
                  <ImageIcon className="w-3 h-3" />{isAr ? `إظهار الصور (${m.remote_images})` : `Show images (${m.remote_images})`}
                </button>
              )}
              {view === 'html' && !!m.remote_images && !images && <span className="text-[10px] text-slate-400">{isAr ? 'الصور الخارجية محجوبة — قد تُعلم المرسل أنك فتحت الرسالة.' : 'Remote images blocked — they can tell the sender you opened it.'}</span>}
            </div>
          )}
          {hasHtml && view === 'html' ? (
            <SafeHtmlFrame html={m.html!} allowImages={images} maxHeight={full ? 1400 : 420} />
          ) : (
            <div dir="auto" className={`text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${!full && long ? 'max-h-56 overflow-hidden' : ''}`}>
              {m.text || (isAr ? '(لا نص)' : '(no text)')}
            </div>
          )}
          {!full && (long || (hasHtml && view === 'html')) && (
            <button type="button" onClick={() => setFull(true)} className="text-[11px] text-orange-600 hover:text-orange-700">{isAr ? 'عرض الرسالة كاملة' : 'Show the whole message'}</button>
          )}
          {!!m.attachments?.length && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {m.attachments.map((a, i) => (
                <span key={i} className="inline-flex max-w-full items-center gap-1 text-[10px] bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-600 break-all" dir="ltr">
                  <Paperclip className="w-3 h-3 shrink-0" />{a.filename || 'file'}{a.size ? ` · ${kb(a.size)}` : ''}
                </span>
              ))}
              <span className="text-[10px] text-slate-400">{isAr ? 'المرفقات نفسها في Gmail (crateuae@gmail.com).' : 'The files themselves are in Gmail (crateuae@gmail.com).'}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Composer({ isAr, from0, to0, subject0, text0, replyToId, refType, refId, onSent, onCancel }: {
  isAr: boolean; from0: string; to0: string; subject0: string; text0: string; replyToId: string | null
  refType?: RefType; refId?: string; onSent: () => void; onCancel?: () => void
}) {
  const [from, setFrom] = useState(from0)
  const [to, setTo] = useState(to0)
  const [cc, setCc] = useState('')
  const [showCc, setShowCc] = useState(false)
  const [subject, setSubject] = useState(subject0)
  const [html, setHtml] = useState('')
  const [editorKey, setEditorKey] = useState(0)
  const plain = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim()
  const [signature, setSignature] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-300'

  const send = async () => {
    if (!to.trim() || !subject.trim() || !plain) { setMsg({ ok: false, t: isAr ? 'أكمل: إلى، الموضوع، النص.' : 'Fill in To, Subject and the message.' }); return }
    if (!window.confirm(isAr ? `إرسال الرسالة من ${from} إلى ${to}؟` : `Send from ${from} to ${to}?`)) return
    setBusy(true); setMsg(null)
    try {
      const r = await fetch('/api/admin/mail', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from, to, cc, subject, html, signature, reply_to_id: replyToId, ref_type: refType, ref_id: refId }),
      })
      const j = await r.json().catch(() => ({}))
      if (r.ok) { setHtml(''); setEditorKey(k => k + 1); setMsg({ ok: true, t: isAr ? 'أُرسلت الرسالة.' : 'Sent.' }); onSent() }
      else setMsg({ ok: false, t: (isAr ? 'لم تُرسل: ' : 'Not sent: ') + (j.error ?? r.status) })
    } finally { setBusy(false) }
  }

  return (
    <div className="min-w-0 rounded-2xl border-2 border-orange-100 bg-white p-3 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1.5 sm:gap-y-2 items-center">
        <label className="text-[10px] text-slate-400 font-bold">{isAr ? 'من' : 'From'}</label>
        <select value={from} onChange={e => setFrom(e.target.value)} className={inp} dir="ltr">
          {MAILBOXES.map(b => <option key={b} value={b}>{b}</option>)}
        </select>
        <label className="text-[10px] text-slate-400 font-bold">{isAr ? 'إلى' : 'To'}</label>
        <div className="flex gap-2 min-w-0">
          <input value={to} onChange={e => setTo(e.target.value)} placeholder="name@company.com" className={`${inp} min-w-0`} dir="ltr" />
          {!showCc && <button type="button" onClick={() => setShowCc(true)} className="shrink-0 text-[11px] text-slate-500 hover:text-slate-800 px-2">Cc</button>}
        </div>
        {showCc && <>
          <label className="text-[10px] text-slate-400 font-bold">Cc</label>
          <input value={cc} onChange={e => setCc(e.target.value)} placeholder="a@x.com, b@y.com" className={inp} dir="ltr" />
        </>}
        <label className="text-[10px] text-slate-400 font-bold">{isAr ? 'الموضوع' : 'Subject'}</label>
        <input value={subject} onChange={e => setSubject(e.target.value)} className={inp} dir="auto" />
      </div>
      <MailEditor key={editorKey} initialHtml={editorKey === 0 && text0 ? textToEditorHtml(text0) : ''} onChange={setHtml} isAr={isAr} />
      {signature && (
        // Our own generated signature (not inbound mail) — still isolated in a sandboxed frame, no scripts.
        <iframe title="signature" sandbox="" srcDoc={`<body style="margin:0;padding:0 4px 4px">${signatureHtml(from)}</body>`}
          className="w-full h-[140px] rounded-xl border border-dashed border-slate-200 bg-white pointer-events-none" />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
          <input type="checkbox" checked={signature} onChange={e => setSignature(e.target.checked)} className="accent-orange-500" />
          {isAr ? 'إضافة التوقيع' : 'Add signature'}
        </label>
        {refType && <span className={`text-[10px] px-2 py-0.5 rounded-full border ${REF_META[refType].tone}`}>{isAr ? 'تُربط بـ: ' : 'Linked to: '}{isAr ? REF_META[refType].ar : REF_META[refType].en}</span>}
        {msg && <span className={`min-w-0 break-words text-[11px] ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.t}</span>}
        <span className="ms-auto flex gap-2">
          {onCancel && <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"><X className="w-3.5 h-3.5" />{isAr ? 'إلغاء' : 'Cancel'}</button>}
          <button type="button" onClick={send} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 disabled:opacity-50">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}{isAr ? 'إرسال' : 'Send'}
          </button>
        </span>
      </div>
    </div>
  )
}

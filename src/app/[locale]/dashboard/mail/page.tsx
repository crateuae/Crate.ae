'use client'
/**
 * /dashboard/mail — one place for all email: what arrived at uae@ / info@crate.ae and everything the
 * platform sent (manual replies and automatic transactional mail), grouped by the outside address.
 * Each conversation shows the records it belongs to (buyer requests, supplier offers, requests,
 * campaigns, directory suppliers, label orders) with a link straight to them, and the sections show
 * the same conversation in their own mail panel (components/mail/MailThread).
 *
 * URL state: ?f=<folder> &q=<search> &c=<address> &ref=<type>:<id> &compose=1 &to=<address>
 */
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Mail, Search, RefreshCw, Loader2, PenLine, Archive, ArchiveRestore, MailOpen, MailWarning, ArrowRight, Link2, Inbox, ExternalLink, Database } from 'lucide-react'
import MailThread, { type ThreadData } from '@/components/mail/MailThread'
import { FOLDERS, REF_META, RISK_LABEL, isRefType, type Conversation, type Folder, type MailSetup, type RefType } from '@/lib/mail/model'

export default function MailPage() {
  return <Suspense fallback={null}><MailInner /></Suspense>
}

function MailInner() {
  const pathname = usePathname()
  const locale = pathname.split('/')[1] || 'ar'
  const isAr = locale === 'ar'
  const router = useRouter()
  const sp = useSearchParams()
  const folder = (FOLDERS.some(f => f.key === sp.get('f')) ? sp.get('f') : 'inbox') as Folder
  const contact = sp.get('c')
  const refParam = sp.get('ref')
  const ref = useMemo(() => {
    if (!refParam) return null
    const i = refParam.indexOf(':'); const t = refParam.slice(0, i)
    return i > 0 && isRefType(t) ? { type: t as RefType, id: refParam.slice(i + 1) } : null
  }, [refParam])
  const composing = sp.get('compose') === '1'

  const [list, setList] = useState<Conversation[]>([])
  const [counts, setCounts] = useState<Record<Folder, number> | null>(null)
  const [setup, setSetup] = useState<MailSetup | null>(null)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState(sp.get('q') ?? '')
  const [thread, setThread] = useState<ThreadData | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const setParams = useCallback((patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === '') p.delete(k); else p.set(k, v) }
    router.replace(`${pathname}${p.toString() ? `?${p}` : ''}`, { scroll: false })
  }, [sp, router, pathname])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const p = new URLSearchParams({ folder })
      const qq = sp.get('q'); if (qq) p.set('q', qq)
      const r = await fetch(`/api/admin/mail?${p}`, { cache: 'no-store' })
      const j = await r.json().catch(() => null)
      if (r.ok && j) { setList(j.conversations ?? []); setCounts(j.counts ?? null); setSetup(j.setup ?? null) }
    } finally { setLoading(false) }
  }, [folder, sp])
  useEffect(() => { load() }, [load])

  const selected = list.find(c => c.contact === contact) ?? null

  // Opening an unread conversation reads it.
  useEffect(() => {
    if (!contact || !selected?.unread || !setup?.state) return
    fetch('/api/admin/mail', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contact, read: true }) })
      .then(() => setList(l => l.map(c => (c.contact === contact ? { ...c, unread: 0 } : c))))
      .catch(() => {})
  }, [contact, selected?.unread, setup?.state])

  const mark = async (change: { read?: boolean; archived?: boolean }) => {
    if (!contact) return
    await fetch('/api/admin/mail', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contact, ...change }) })
    if (change.archived) setParams({ c: null })
    load()
  }

  const fmt = (iso: string) => {
    const d = new Date(iso); const today = new Date()
    return d.toDateString() === today.toDateString()
      ? d.toLocaleTimeString(isAr ? 'ar-AE' : 'en-AE', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(isAr ? 'ar-AE' : 'en-AE', { day: 'numeric', month: 'short' })
  }

  const showThread = !!(contact || ref || composing)
  const newTo = sp.get('to')

  return (
    <div className="p-4 sm:p-6 space-y-4 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-10 h-10 shrink-0 rounded-2xl bg-orange-50 flex items-center justify-center"><Mail className="w-5 h-5 text-orange-500" /></div>
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="text-xl font-black text-gray-900">{isAr ? 'البريد' : 'Mail'}</h1>
          <p className="text-xs text-gray-500 break-words">{isAr ? 'وارد وصادر uae@ و info@crate.ae في مكان واحد، مربوط بالطلبات والعروض والحملات.' : 'Incoming and outgoing mail for uae@ and info@crate.ae in one place, linked to requests, offers and campaigns.'}</p>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { load(); setReloadKey(k => k + 1) }} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs text-gray-600 hover:bg-gray-50">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />{isAr ? 'تحديث' : 'Refresh'}
          </button>
          <button type="button" onClick={() => setParams({ compose: '1', c: null, ref: null, to: null })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600">
            <PenLine className="w-3.5 h-3.5" />{isAr ? 'رسالة جديدة' : 'New message'}
          </button>
        </div>
      </div>

      {setup && (!setup.outbound || !setup.state) && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <Database className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="min-w-0 break-words">{isAr
            ? 'خطوة إعداد واحدة: شغّل ملف supabase/mail_unified.sql في Supabase لتفعيل سجل المرسل وحالة المقروء/الأرشيف. الوارد يعمل الآن.'
            : 'One setup step: run supabase/mail_unified.sql in Supabase to turn on the sent log and read/archive state. Incoming mail already works.'}</span>
        </div>
      )}

      {/* Folders + search */}
      <div className="flex flex-wrap items-center gap-2">
        {FOLDERS.map(f => (
          <button key={f.key} type="button" onClick={() => setParams({ f: f.key === 'inbox' ? null : f.key })}
            className={`px-3 py-1.5 rounded-xl text-xs border whitespace-nowrap transition-colors ${folder === f.key ? 'bg-orange-500 text-white border-orange-500 font-bold' : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'}`}>
            {isAr ? f.ar : f.en}{counts ? <span className={`ms-1.5 ${folder === f.key ? 'text-orange-100' : 'text-gray-400'}`}>{counts[f.key]}</span> : null}
          </button>
        ))}
        <form className="ms-auto relative w-full sm:w-72" onSubmit={e => { e.preventDefault(); setParams({ q: q.trim() || null }) }}>
          <Search className="w-3.5 h-3.5 text-gray-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={isAr ? 'بحث في الموضوع والنص والعنوان…' : 'Search subject, text, address…'}
            className="w-full rounded-xl border border-gray-200 bg-white ps-9 pe-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </form>
      </div>

      <div className={`grid grid-cols-1 gap-4 items-start ${showThread ? 'lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)_260px] 2xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)_280px]' : ''}`}>
        {/* Conversation list */}
        <div className={`min-w-0 bg-white rounded-2xl border border-gray-200 overflow-hidden ${showThread ? 'hidden lg:block' : ''}`}>
          {loading && !list.length ? (
            <div className="p-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-300" /></div>
          ) : !list.length ? (
            <div className="p-10 text-center text-xs text-gray-400"><Inbox className="w-8 h-8 mx-auto mb-2 text-gray-200" />{isAr ? 'لا رسائل هنا.' : 'Nothing here.'}</div>
          ) : (
            <ul className={`divide-y divide-gray-100 ${showThread ? 'max-h-[calc(100vh-260px)] overflow-y-auto' : ''}`}>
              {list.map(c => {
                const active = c.contact === contact
                return (
                  <li key={c.contact}>
                    <button type="button" onClick={() => setParams({ c: c.contact, ref: null, compose: null, to: null })}
                      className={`w-full text-start px-4 py-3 flex gap-3 transition-colors ${active ? 'bg-orange-50' : 'hover:bg-gray-50'}`}>
                      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${c.unread ? 'bg-orange-500' : 'bg-transparent'}`} />
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={`min-w-0 truncate text-[13px] ${c.unread ? 'font-bold text-gray-900' : 'text-gray-700'}`} dir="auto">{c.name || c.contact}</span>
                          {c.risk !== 'low' && <span className={`shrink-0 whitespace-nowrap text-[9px] px-1.5 py-0.5 rounded-full ${RISK_LABEL[c.risk].badge}`}>{isAr ? RISK_LABEL[c.risk].ar : RISK_LABEL[c.risk].en}</span>}
                          <span className="ms-auto shrink-0 text-[10px] text-gray-400 whitespace-nowrap">{fmt(c.last_at)}</span>
                        </span>
                        {c.name && <span className="block truncate text-[10px] text-gray-400" dir="ltr">{c.contact}</span>}
                        <span className={`block truncate text-xs ${c.unread ? 'text-gray-800' : 'text-gray-600'}`} dir="auto">
                          {c.last_dir === 'out' && <span className="text-orange-600">{isAr ? 'أنت: ' : 'You: '}</span>}{c.subject || (isAr ? '(بلا موضوع)' : '(no subject)')}
                        </span>
                        {c.snippet && <span className="block truncate text-[11px] text-gray-400" dir="auto">{c.snippet}</span>}
                        <span className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="text-[10px] text-gray-400">{c.count} {isAr ? 'رسالة' : c.count === 1 ? 'message' : 'messages'}</span>
                          {c.unread > 1 && <span className="min-w-4 text-center text-[10px] px-1.5 rounded-full bg-orange-500 text-white tabular-nums">{c.unread}</span>}
                          {c.refs.slice(0, 3).map(r => (
                            <span key={`${r.type}:${r.id}`} className={`whitespace-nowrap text-[9px] px-1.5 py-0.5 rounded-full border ${REF_META[r.type].tone}`}>{isAr ? REF_META[r.type].ar : REF_META[r.type].en}</span>
                          ))}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Thread */}
        {showThread && (
          <div className="bg-white rounded-2xl border border-gray-200 p-4 lg:p-5 space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setParams({ c: null, ref: null, compose: null, to: null })} className="lg:hidden shrink-0 inline-flex items-center gap-1 px-2 py-1 -ms-2 rounded-lg text-xs text-gray-500 hover:bg-gray-50">
                <ArrowRight className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />{isAr ? 'القائمة' : 'List'}
              </button>
              <div className="min-w-0 flex-1 basis-40">
                <div className="text-sm font-bold text-gray-900 truncate" dir="auto">
                  {composing && !contact ? (isAr ? 'رسالة جديدة' : 'New message') : selected?.name || contact || (ref ? `${isAr ? REF_META[ref.type].ar : REF_META[ref.type].en}` : '')}
                </div>
                {contact && <div className="text-[11px] text-gray-400 break-all" dir="ltr">{contact}{selected?.mailbox ? ` · ${selected.mailbox}` : ''}</div>}
              </div>
              {contact && setup?.state && selected && (
                <div className="ms-auto flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => mark({ read: false })} title={isAr ? 'تعليم كغير مقروء' : 'Mark unread'} className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50"><MailWarning className="w-3.5 h-3.5" /></button>
                  {selected.archived
                    ? <button type="button" onClick={() => mark({ archived: false })} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs text-gray-600 hover:bg-gray-50"><ArchiveRestore className="w-3.5 h-3.5" />{isAr ? 'إعادة للوارد' : 'Move to inbox'}</button>
                    : <button type="button" onClick={() => mark({ archived: true })} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs text-gray-600 hover:bg-gray-50"><Archive className="w-3.5 h-3.5" />{isAr ? 'أرشفة' : 'Archive'}</button>}
                </div>
              )}
              {!contact && !setup?.state && <MailOpen className="ms-auto w-4 h-4 text-gray-300" />}
            </div>
            <MailThread
              key={`${contact ?? ''}|${refParam ?? ''}|${composing ? newTo ?? 'new' : ''}`}
              isAr={isAr} locale={locale}
              contact={contact ?? (composing ? newTo : null)}
              refType={ref?.type} refId={ref?.id}
              reloadKey={reloadKey}
              onData={setThread}
              onSent={() => { load(); if (composing && !contact) setParams({ compose: null }) }}
            />
          </div>
        )}

        {/* Linked records */}
        {showThread && (
          <aside className="hidden xl:block min-w-0 space-y-3">
            <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500"><Link2 className="w-3.5 h-3.5" />{isAr ? 'مرتبط بهذه المراسلة' : 'Linked to this conversation'}</div>
              {!thread ? <Loader2 className="w-4 h-4 animate-spin text-gray-300" />
                : !thread.related.length ? <p className="text-[11px] text-gray-400">{isAr ? 'لا سجلات بنفس العنوان. اكتب من داخل طلب أو عرض ليُربط تلقائياً.' : 'No records with this address. Write from inside a request or offer to link it.'}</p>
                  : (
                    <ul className="space-y-2">
                      {thread.related.map(r => {
                        const external = r.type === 'provider'
                        const href = `/${locale}${r.path}`
                        return (
                          <li key={`${r.type}:${r.id}`}>
                            <Link href={href} target={external ? '_blank' : undefined} className="block rounded-xl border border-gray-100 hover:border-orange-200 hover:bg-orange-50/40 px-3 py-2 space-y-1">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className={`whitespace-nowrap text-[9px] px-1.5 py-0.5 rounded-full border ${REF_META[r.type].tone}`}>{isAr ? REF_META[r.type].ar : REF_META[r.type].en}</span>
                                {r.via === 'link' && <span className="text-[9px] text-gray-400">{isAr ? 'مراسلة عنه' : 'mail about it'}</span>}
                                <ExternalLink className="w-3 h-3 text-gray-300 ms-auto" />
                              </span>
                              <span className="block text-xs text-gray-800 truncate" dir="auto">{r.title}</span>
                              {(r.status || r.at) && <span className="block text-[10px] text-gray-400">{r.status ?? ''}{r.status && r.at ? ' · ' : ''}{r.at ? new Date(r.at).toLocaleDateString(isAr ? 'ar-AE' : 'en-AE') : ''}</span>}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  )}
            </div>
            <p className="text-[10px] text-gray-400 px-1 leading-relaxed">
              {isAr ? 'نص الرسائل يُعرض كنص فقط للأمان. المرفقات نفسها في Gmail: crateuae@gmail.com.' : 'Messages are shown as plain text for safety. Attachments themselves are in Gmail: crateuae@gmail.com.'}
            </p>
          </aside>
        )}
      </div>
    </div>
  )
}

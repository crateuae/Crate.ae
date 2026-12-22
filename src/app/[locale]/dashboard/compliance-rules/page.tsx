'use client'
/**
 * Compliance rules — the label requirements the compliance checker applies (table compliance_rules,
 * read by lib/compliance/engine). What is edited here is exactly what the checker uses.
 * A rule whose field is one the engine checks by itself is "automatic"; any other field shows
 * as "manual review" in the checker's report.
 */
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import { Plus, Pencil, Trash2, X, Search, ShieldCheck, Loader2, Check, Bot, Hand } from 'lucide-react'

interface Rule {
  id: string; product_class: string; standard_ref: string; clause: string
  requirement_ar: string; requirement_en: string; field_to_check: string; is_mandatory: boolean; created_at: string
}
type Draft = Omit<Rule, 'id' | 'created_at'>

const CLASS_LABEL: Record<string, { ar: string; en: string }> = {
  food_general: { ar: 'أغذية — عام (يسري على الكل)', en: 'Food — general (applies to all)' },
  beverage_general: { ar: 'مشروبات', en: 'Beverages' },
  beverage_energy: { ar: 'مشروبات الطاقة', en: 'Energy drinks' },
  dairy: { ar: 'ألبان', en: 'Dairy' },
}
const EMPTY: Draft = { product_class: 'food_general', standard_ref: 'UAE.S 9:2019', clause: '', requirement_ar: '', requirement_en: '', field_to_check: '', is_mandatory: true }

export default function ComplianceRulesPage() {
  const isAr = ((useParams().locale as string) || 'ar') === 'ar'
  const [rules, setRules] = useState<Rule[]>([])
  const [classes, setClasses] = useState<string[]>([])
  const [auto, setAuto] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [cls, setCls] = useState('all')
  const [edit, setEdit] = useState<{ id: string | null; d: Draft } | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true); setErr('')
    const r = await fetch('/api/admin/compliance-rules', { cache: 'no-store' })
    const j = await r.json().catch(() => ({}))
    if (r.ok) { setRules(j.rules ?? []); setClasses(j.classes ?? []); setAuto(j.auto_fields ?? []) }
    else setErr(j.error ?? String(r.status))
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const list = useMemo(() => {
    const n = q.trim().toLowerCase()
    return rules.filter(r => (cls === 'all' || r.product_class === cls) &&
      (!n || [r.requirement_ar, r.requirement_en, r.standard_ref, r.clause, r.field_to_check].join(' ').toLowerCase().includes(n)))
  }, [rules, q, cls])
  const groups = useMemo(() => {
    const m = new Map<string, Rule[]>()
    for (const r of list) m.set(r.product_class, [...(m.get(r.product_class) ?? []), r])
    return [...m.entries()]
  }, [list])

  const save = async () => {
    if (!edit) return
    setBusy(true); setErr('')
    const r = await fetch('/api/admin/compliance-rules', {
      method: edit.id ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(edit.id ? { id: edit.id, ...edit.d } : edit.d),
    })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) { setErr(j.error ?? String(r.status)); return }
    setEdit(null); load()
  }
  const remove = async (r: Rule) => {
    if (!window.confirm(isAr ? `حذف القاعدة «${r.requirement_ar}» نهائياً؟ لن يطبّقها الفاحص بعد الآن.` : `Delete the rule "${r.requirement_en}" permanently? The checker will stop applying it.`)) return
    const res = await fetch(`/api/admin/compliance-rules?id=${r.id}`, { method: 'DELETE' })
    if (res.ok) setRules(x => x.filter(y => y.id !== r.id))
    else setErr((await res.json().catch(() => ({}))).error ?? String(res.status))
  }
  const label = (c: string) => CLASS_LABEL[c] ? (isAr ? CLASS_LABEL[c].ar : CLASS_LABEL[c].en) : c
  const inp = 'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200'

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="shrink-0 w-10 h-10 rounded-2xl bg-orange-50 flex items-center justify-center"><ShieldCheck className="w-5 h-5 text-orange-500" /></div>
        <div className="flex-1 min-w-[12rem]">
          <h1 className="text-xl font-black text-gray-900 break-words">{isAr ? 'اشتراطات التسجيل' : 'Compliance rules'}</h1>
          <p className="text-xs text-gray-500">{isAr ? 'قواعد البطاقة التي يطبّقها فاحص الامتثال على المنتجات — التعديل هنا يغيّر الفحص مباشرة.' : 'The label rules the compliance checker applies — editing here changes the check directly.'}</p>
        </div>
        <button type="button" onClick={() => setEdit({ id: null, d: { ...EMPTY } })} className="ms-auto shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600">
          <Plus className="w-4 h-4" />{isAr ? 'قاعدة جديدة' : 'New rule'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={cls} onChange={e => setCls(e.target.value)} className="w-full sm:w-auto min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm">
          <option value="all">{isAr ? 'كل الفئات' : 'All classes'}</option>
          {classes.map(c => <option key={c} value={c}>{label(c)}</option>)}
        </select>
        <label className="relative w-full sm:w-auto">
          <Search className="w-4 h-4 text-gray-400 absolute top-2.5 start-2.5" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={isAr ? 'بحث في القواعد…' : 'Search rules…'} className="rounded-xl border border-gray-200 bg-white ps-8 pe-3 py-2 text-sm w-full sm:w-64" />
        </label>
        <span className="text-xs text-gray-400 sm:ms-auto">{rules.length} {isAr ? 'قاعدة' : 'rules'} · <Bot className="inline w-3 h-3" /> {rules.filter(r => auto.includes(r.field_to_check)).length} {isAr ? 'تلقائية' : 'automatic'}</span>
      </div>

      {err && <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2 break-words">{err}</p>}

      {loading ? <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-gray-300" /></div>
        : !groups.length ? <p className="text-center text-sm text-gray-400 py-12">{isAr ? 'لا قواعد.' : 'No rules.'}</p>
          : groups.map(([c, rs]) => (
            <section key={c} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <h2 className="px-4 py-3 bg-gray-50 border-b border-gray-100 text-sm font-bold text-gray-700">{label(c)} <span className="text-gray-400 font-normal">· {rs.length}</span></h2>
              <ul className="divide-y divide-gray-100">
                {rs.map(r => {
                  const isAuto = auto.includes(r.field_to_check)
                  return (
                    <li key={r.id} className="px-4 py-3 flex items-start gap-2 sm:gap-3">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="text-sm text-gray-900 break-words">{isAr ? r.requirement_ar : r.requirement_en}</div>
                        <div className="text-xs text-gray-400 break-words" dir={isAr ? 'ltr' : 'rtl'}>{isAr ? r.requirement_en : r.requirement_ar}</div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-100" dir="ltr">{r.standard_ref}{r.clause && r.clause !== '-' ? ` §${r.clause}` : ''}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${r.is_mandatory ? 'bg-red-50 text-red-700 border-red-100' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>{r.is_mandatory ? (isAr ? 'إلزامي' : 'Mandatory') : (isAr ? 'اختياري' : 'Optional')}</span>
                          <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border ${isAuto ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                            {isAuto ? <Bot className="w-3 h-3" /> : <Hand className="w-3 h-3" />}{isAuto ? (isAr ? 'فحص تلقائي' : 'Checked automatically') : (isAr ? 'مراجعة يدوية' : 'Manual review')}
                          </span>
                          <span className="text-[10px] text-gray-400 font-mono break-all" dir="ltr">{r.field_to_check}</span>
                        </div>
                      </div>
                      <button type="button" onClick={() => setEdit({ id: r.id, d: { product_class: r.product_class, standard_ref: r.standard_ref, clause: r.clause, requirement_ar: r.requirement_ar, requirement_en: r.requirement_en, field_to_check: r.field_to_check, is_mandatory: r.is_mandatory } })}
                        className="shrink-0 p-2 rounded-lg text-gray-400 hover:text-orange-600 hover:bg-orange-50" title={isAr ? 'تعديل' : 'Edit'}><Pencil className="w-4 h-4" /></button>
                      <button type="button" onClick={() => remove(r)} className="shrink-0 p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50" title={isAr ? 'حذف' : 'Delete'}><Trash2 className="w-4 h-4" /></button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}

      {edit && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-3 sm:p-4" onClick={() => !busy && setEdit(null)}>
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-5 space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-black text-gray-900">{edit.id ? (isAr ? 'تعديل قاعدة' : 'Edit rule') : (isAr ? 'قاعدة جديدة' : 'New rule')}</h2>
              <button type="button" onClick={() => setEdit(null)}><X className="w-4 h-4 text-gray-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="block text-xs text-gray-500 space-y-1">{isAr ? 'الفئة' : 'Class'}
                <select value={edit.d.product_class} onChange={e => setEdit({ ...edit, d: { ...edit.d, product_class: e.target.value } })} className={inp}>
                  {classes.map(c => <option key={c} value={c}>{label(c)}</option>)}
                </select>
              </label>
              <label className="block text-xs text-gray-500 space-y-1">{isAr ? 'المواصفة' : 'Standard'}
                <input value={edit.d.standard_ref} onChange={e => setEdit({ ...edit, d: { ...edit.d, standard_ref: e.target.value } })} className={inp} dir="ltr" />
              </label>
              <label className="block text-xs text-gray-500 space-y-1">{isAr ? 'البند' : 'Clause'}
                <input value={edit.d.clause} onChange={e => setEdit({ ...edit, d: { ...edit.d, clause: e.target.value } })} className={inp} dir="ltr" />
              </label>
              <label className="block text-xs text-gray-500 space-y-1">{isAr ? 'الحقل المفحوص' : 'Field checked'}
                <input list="auto-fields" value={edit.d.field_to_check} onChange={e => setEdit({ ...edit, d: { ...edit.d, field_to_check: e.target.value } })} className={inp} dir="ltr" />
                <datalist id="auto-fields">{auto.map(f => <option key={f} value={f} />)}</datalist>
              </label>
            </div>
            <label className="block text-xs text-gray-500 space-y-1">{isAr ? 'الاشتراط بالعربية' : 'Requirement (Arabic)'}
              <textarea value={edit.d.requirement_ar} onChange={e => setEdit({ ...edit, d: { ...edit.d, requirement_ar: e.target.value } })} rows={2} className={inp} dir="rtl" />
            </label>
            <label className="block text-xs text-gray-500 space-y-1">{isAr ? 'الاشتراط بالإنجليزية' : 'Requirement (English)'}
              <textarea value={edit.d.requirement_en} onChange={e => setEdit({ ...edit, d: { ...edit.d, requirement_en: e.target.value } })} rows={2} className={inp} dir="ltr" />
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={edit.d.is_mandatory} onChange={e => setEdit({ ...edit, d: { ...edit.d, is_mandatory: e.target.checked } })} className="accent-orange-500" />
              {isAr ? 'إلزامي' : 'Mandatory'}
            </label>
            <p className="text-[11px] text-gray-400">{auto.includes(edit.d.field_to_check) ? (isAr ? 'هذا الحقل يفحصه النظام تلقائياً.' : 'The system checks this field automatically.') : (isAr ? 'حقل غير معروف للفاحص — سيظهر في التقرير «مراجعة يدوية».' : 'Field unknown to the checker — it shows as "manual review" in the report.')}</p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEdit(null)} className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600">{isAr ? 'إلغاء' : 'Cancel'}</button>
              <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 disabled:opacity-50">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{isAr ? 'حفظ' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

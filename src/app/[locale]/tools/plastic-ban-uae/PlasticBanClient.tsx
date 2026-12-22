'use client'
import { useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { ITEMS, MATERIALS, verdict, type ItemId, type Material } from '@/lib/plastic-ban/rules'

const OFFICIAL = [
  { u: 'https://www.dm.gov.ae/dubai-to-enforce-final-phase-of-single-use-plastic-ban-from-2026/', en: 'Dubai Municipality notice', ar: 'إعلان بلدية دبي' },
  { u: 'https://dlp.dubai.gov.ae/Legislation%20Reference/2023/Executive%20Council%20Resolution%20No.%20(124)%20of%202023%20Regulating%20the%20Use%20of%20Single-use%20Products.html', en: 'Resolution 124 of 2023 (text)', ar: 'نص القرار 124 لسنة 2023' },
]

export default function PlasticBanClient({ locale }: { locale: 'ar' | 'en' }) {
  const isAr = locale === 'ar'
  const [item, setItem] = useState<ItemId | null>(null)
  const [mat, setMat] = useState<Material | null>(null)
  const v = item && mat ? verdict(item, mat) : null

  const t = isAr ? {
    h: 'هل هذا المنتج مقيَّد في الإمارات؟', sub: 'اختيارين فقط.', q1: '١. ما المنتج؟', q2: '٢. ما مادته؟',
    restricted: 'مقيَّد', restrictedD: 'استيراد هذا المنتج وتصنيعه والاتجار به ممنوع منذ 1 يناير 2026 حسب المصادر. اختر بديلاً غير بلاستيكي.',
    check: 'مشروط — تحقّق قبل الشحن', checkD: 'تُذكر هذه المادة بديلاً مقبولاً بشروط (اعتماد أو إثبات المحتوى)، والمصادر تختلف. اطلب شهادة المورّد وراجع النص الرسمي.',
    notcovered: 'غير مشمول بقيود البلاستيك', notcoveredD: 'هذه المادة ليست بلاستيكاً. قد تنطبق قواعد أخرى (مثل رسوم الأكياس غير البلاستيكية في دبي).',
    note: 'المعلومات من مصادر ثانوية وقد تتغيّر. الاستثناءات (كالتصدير) لم أتأكد منها. راجع النص الرسمي:',
  } : {
    h: 'Is this product restricted in the UAE?', sub: 'Just two choices.', q1: '1. What is the product?', q2: '2. What is it made of?',
    restricted: 'Restricted', restrictedD: 'Importing, manufacturing and trading this item has been restricted since 1 Jan 2026 per the sources. Choose a non-plastic alternative.',
    check: 'Conditional — check before shipping', checkD: 'This material is cited as an acceptable alternative with conditions (approval or proof of content), and sources differ. Ask the supplier for certification and read the official text.',
    notcovered: 'Not covered by the plastics restrictions', notcoveredD: 'This is not a plastic. Other rules may apply (for example Dubai fees on non-plastic bags).',
    note: 'Information comes from secondary sources and may change. Exemptions (such as export) are unconfirmed. Read the official text:',
  }
  const tone = { restricted: 'border-red-200 bg-red-50 text-red-800', check: 'border-amber-200 bg-amber-50 text-amber-800', notcovered: 'border-emerald-200 bg-emerald-50 text-emerald-800' }
  const pill = (on: boolean) => `rounded-xl border px-3 py-2.5 text-sm text-start transition-colors ${on ? 'border-orange-400 bg-orange-50 text-orange-700' : 'border-stone-200 bg-white text-stone-700 hover:border-orange-200'}`

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/40 to-white" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="text-2xl font-bold text-stone-900">{t.h}</h1>
        <p className="mt-1 text-sm text-stone-500">{t.sub}</p>

        <p className="mt-6 mb-2 text-sm font-medium text-stone-600">{t.q1}</p>
        <div className="grid grid-cols-2 gap-2">
          {ITEMS.map(i => <button key={i.id} onClick={() => setItem(i.id)} className={pill(item === i.id)}>{isAr ? i.ar : i.en}</button>)}
        </div>

        {item && (<>
          <p className="mt-6 mb-2 text-sm font-medium text-stone-600">{t.q2}</p>
          <div className="grid grid-cols-2 gap-2">
            {MATERIALS.map(m => <button key={m.id} onClick={() => setMat(m.id)} className={pill(mat === m.id)}>{isAr ? m.ar : m.en}</button>)}
          </div>
        </>)}

        <div className="mt-6" aria-live="polite">
          {v && (
            <div className={`rounded-2xl border p-5 ${tone[v]}`}>
              <div className="flex items-center gap-2 text-lg font-semibold">
                {v === 'restricted' ? <XCircle className="h-6 w-6" /> : v === 'check' ? <AlertTriangle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
                {t[v]}
              </div>
              <p className="mt-2 text-sm">{t[`${v}D` as 'restrictedD']}</p>
            </div>
          )}
        </div>

        {v && (
          <p className="mt-6 text-xs text-stone-400">{t.note}{' '}
            {OFFICIAL.map((o, i) => <span key={o.u}>{i > 0 && ' · '}<a href={o.u} target="_blank" rel="noopener noreferrer" className="text-orange-600 hover:underline">{isAr ? o.ar : o.en}</a></span>)}
          </p>
        )}
      </div>
    </div>
  )
}

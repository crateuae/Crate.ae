'use client'
import { useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { KINDS, MATS, bagVerdict, type BagKind, type BagMat, type Thick } from '@/lib/plastic-ban/bags'

const OFFICIAL = { u: 'https://www.dm.gov.ae/dubai-to-enforce-final-phase-of-single-use-plastic-ban-from-2026/', en: 'Dubai Municipality notice', ar: 'إعلان بلدية دبي' }

export default function BagsClient({ locale }: { locale: 'ar' | 'en' }) {
  const isAr = locale === 'ar'
  const [kind, setKind] = useState<BagKind | null>(null)
  const [mat, setMat] = useState<BagMat | null>(null)
  const [thick, setThick] = useState<Thick | null>(null)
  const ready = kind && mat && (thick || mat === 'fabric')
  const v = ready ? bagVerdict(kind!, mat!, thick ?? 'thick') : null

  const t = isAr ? {
    h: 'هل هذا الكيس مقيَّد في الإمارات؟', sub: 'ثلاثة اختيارات.', q1: '١. نوع الكيس', q2: '٢. المادة', q3: '٣. السماكة',
    thin: 'أقل من 50 ميكرون', thick: '50 ميكرون فأكثر',
    restricted: 'مقيَّد', restrictedD: 'كيس بلاستيكي رقيق للتسوق: مقيَّد. دبي تحظر أكياس البلاستيك للاستعمال الواحد منذ يناير 2024، والحظر الاتحادي على الأقل من 50 ميكرون مصدره تغطية صحفية.',
    check: 'تحقّق قبل الشحن', checkD: 'أكّدت من الإعلان الرسمي أن دبي تحظر كل أكياس الاستعمال الواحد منذ يونيو 2024. الاستثناءات (أدوية، نفايات، لفافات الأغذية الطازجة، الأكياس الكبيرة) والفرق بين الإمارات والمواد البديلة غير مؤكدة من النص. اطلب من الجهة المسجِّلة أو المورّد ما يثبت وضع المنتج.',
    notcovered: 'غير مشمول', notcoveredD: 'الكيس القماشي القابل لإعادة الاستخدام ليس للاستعمال الواحد، فلا يدخل في هذه القيود. راجع أي متطلبات أخرى للمنتج.',
    note: 'المرجع الرسمي الذي قرأته:',
  } : {
    h: 'Is this bag restricted in the UAE?', sub: 'Three choices.', q1: '1. Bag type', q2: '2. Material', q3: '3. Thickness',
    thin: 'Under 50 microns', thick: '50 microns or thicker',
    restricted: 'Restricted', restrictedD: 'Thin plastic carrier bag: restricted. Dubai has banned single-use plastic bags since Jan 2024; the federal under-50-micron rule comes from press coverage.',
    check: 'Check before shipping', checkD: 'The official notice confirms Dubai bans all single-use bags since June 2024. Exemptions (medicine, refuse, thin fresh-food wraps, large bags), differences between emirates, and alternative materials are not confirmed from the text. Ask the registering authority or supplier for proof of the product status.',
    notcovered: 'Not covered', notcoveredD: 'A reusable fabric bag is not single-use, so these restrictions do not apply. Check any other product requirements.',
    note: 'Official source I read:',
  }
  const tone = { restricted: 'border-red-200 bg-red-50 text-red-800', check: 'border-amber-200 bg-amber-50 text-amber-800', notcovered: 'border-emerald-200 bg-emerald-50 text-emerald-800' }
  const pill = (on: boolean) => `rounded-xl border px-3 py-2.5 text-sm text-start transition-colors ${on ? 'border-orange-400 bg-orange-50 text-orange-700' : 'border-stone-200 bg-white text-stone-700 hover:border-orange-200'}`

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/40 to-white" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="text-2xl font-bold text-stone-900">{t.h}</h1>
        <p className="mt-1 text-sm text-stone-500">{t.sub}</p>

        <p className="mt-6 mb-2 text-sm font-medium text-stone-600">{t.q1}</p>
        <div className="grid grid-cols-2 gap-2">{KINDS.map(k => <button key={k.id} onClick={() => setKind(k.id)} className={pill(kind === k.id)}>{isAr ? k.ar : k.en}</button>)}</div>

        {kind && (<><p className="mt-6 mb-2 text-sm font-medium text-stone-600">{t.q2}</p>
          <div className="grid grid-cols-2 gap-2">{MATS.map(m => <button key={m.id} onClick={() => setMat(m.id)} className={pill(mat === m.id)}>{isAr ? m.ar : m.en}</button>)}</div></>)}

        {kind && mat && mat !== 'fabric' && (<><p className="mt-6 mb-2 text-sm font-medium text-stone-600">{t.q3}</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setThick('thin')} className={pill(thick === 'thin')}>{t.thin}</button>
            <button onClick={() => setThick('thick')} className={pill(thick === 'thick')}>{t.thick}</button>
          </div></>)}

        <div className="mt-6" aria-live="polite">
          {v && (
            <div className={`rounded-2xl border p-5 ${tone[v]}`}>
              <div className="flex items-center gap-2 text-lg font-semibold">
                {v === 'restricted' ? <XCircle className="h-6 w-6" /> : v === 'check' ? <AlertTriangle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}{t[v]}
              </div>
              <p className="mt-2 text-sm">{t[`${v}D` as 'restrictedD']}</p>
            </div>
          )}
        </div>
        {v && <p className="mt-6 text-xs text-stone-400">{t.note} <a href={OFFICIAL.u} target="_blank" rel="noopener noreferrer" className="text-orange-600 hover:underline">{isAr ? OFFICIAL.ar : OFFICIAL.en}</a></p>}
      </div>
    </div>
  )
}

'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { shelfLife, addMonths, DEFAULT_MIN_PCT } from '@/lib/shelf-life/calc'

const today = () => new Date().toISOString().slice(0, 10)
const inp = 'w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100'

export default function ShelfLifeClient({ locale }: { locale: 'ar' | 'en' }) {
  const isAr = locale === 'ar'
  const [prod, setProd] = useState('')
  const [mode, setMode] = useState<'expiry' | 'months'>('expiry')
  const [expiry, setExpiry] = useState('')
  const [months, setMonths] = useState('')
  const [arrival, setArrival] = useState('')
  const [minPct, setMinPct] = useState(String(DEFAULT_MIN_PCT))

  const exp = mode === 'expiry' ? expiry : (addMonths(prod, Number(months)) ?? '')
  const r = useMemo(() => shelfLife(prod, exp, arrival, Number(minPct)), [prod, exp, arrival, minPct])

  const t = isAr ? {
    h: 'هل يكفي العمر المتبقي عند الوصول؟', sub: 'ثلاثة تواريخ فقط، والنتيجة فورية.',
    prod: 'تاريخ الإنتاج', expiry: 'تاريخ الانتهاء', months: 'مدة الصلاحية (أشهر)', arr: 'موعد الوصول المتوقع',
    swMonths: 'لا أعرف تاريخ الانتهاء؟ أدخل المدة', swExpiry: 'أدخل تاريخ الانتهاء بدلاً من المدة',
    adv: 'تغيير الحد الأدنى المطلوب', min: 'الحد الأدنى للعمر المتبقي (%)',
    note: 'الحد الأدنى هنا افتراض قابل للتعديل وليس نصاً رسمياً. تأكّد من الجهة المسجِّلة قبل الشحن.',
    wait: 'أدخل التواريخ لتظهر النتيجة.',
    ok: 'يكفي العمر المتبقي', fail: 'العمر المتبقي لا يكفي', expired: 'ينتهي المنتج قبل الوصول أو عنده', order: 'تاريخ الانتهاء يجب أن يكون بعد الإنتاج',
    left: (d: number, p: number) => `يتبقى ${d} يوماً (${p.toFixed(0)}% من مدة الصلاحية)`,
    latest: 'آخر موعد وصول مناسب', margin: (d: number) => d >= 0 ? `لديك هامش ${d} يوماً` : `تجاوزته بـ ${-d} يوماً`,
    next: 'الخطوة التالية', label: 'افحص ملصقك', cost: 'احسب التكلفة الواصلة',
  } : {
    h: 'Is enough shelf life left on arrival?', sub: 'Three dates, instant answer.',
    prod: 'Production date', expiry: 'Expiry date', months: 'Shelf life (months)', arr: 'Expected arrival date',
    swMonths: "Don't know the expiry date? Enter the shelf life", swExpiry: 'Enter the expiry date instead',
    adv: 'Change the required minimum', min: 'Minimum remaining shelf life (%)',
    note: 'The minimum is an adjustable assumption, not an official text. Confirm with the registering authority before shipping.',
    wait: 'Enter the dates to see the result.',
    ok: 'Enough shelf life remains', fail: 'Not enough shelf life remains', expired: 'The product expires before or on arrival', order: 'Expiry must be after production',
    left: (d: number, p: number) => `${d} days left (${p.toFixed(0)}% of the shelf life)`,
    latest: 'Latest suitable arrival date', margin: (d: number) => d >= 0 ? `You have ${d} days of margin` : `Missed by ${-d} days`,
    next: 'Next step', label: 'Check your label', cost: 'Calculate landed cost',
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/40 to-white" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="text-2xl font-bold text-stone-900">{t.h}</h1>
        <p className="mt-1 text-sm text-stone-500">{t.sub}</p>

        <div className="mt-6 space-y-4">
          <label className="block"><span className="mb-1 block text-sm text-stone-600">{t.prod}</span>
            <input type="date" className={inp} value={prod} max={today()} onChange={e => setProd(e.target.value)} /></label>

          {mode === 'expiry'
            ? <label className="block"><span className="mb-1 block text-sm text-stone-600">{t.expiry}</span>
                <input type="date" className={inp} value={expiry} onChange={e => setExpiry(e.target.value)} /></label>
            : <label className="block"><span className="mb-1 block text-sm text-stone-600">{t.months}</span>
                <input type="number" inputMode="numeric" min={1} max={120} className={inp} value={months} onChange={e => setMonths(e.target.value)} /></label>}
          <button type="button" onClick={() => setMode(mode === 'expiry' ? 'months' : 'expiry')} className="text-xs text-orange-600 hover:underline">
            {mode === 'expiry' ? t.swMonths : t.swExpiry}
          </button>

          <label className="block"><span className="mb-1 block text-sm text-stone-600">{t.arr}</span>
            <input type="date" className={inp} value={arrival} min={today()} onChange={e => setArrival(e.target.value)} /></label>
        </div>

        <div className="mt-6" aria-live="polite">
          {r.state === 'incomplete' && <p className="rounded-2xl border border-dashed border-stone-200 p-5 text-center text-sm text-stone-400">{t.wait}</p>}
          {r.state === 'invalid' && <Box tone="amber" icon={<AlertTriangle className="h-6 w-6" />} title={t.order} />}
          {r.state === 'expired' && <Box tone="red" icon={<XCircle className="h-6 w-6" />} title={t.expired} />}
          {(r.state === 'ok' || r.state === 'fail') && (
            <Box tone={r.state === 'ok' ? 'green' : 'red'} icon={r.state === 'ok' ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
              title={r.state === 'ok' ? t.ok : t.fail}>
              <p>{t.left(r.remainingDays, r.pct)}</p>
              <p className="mt-2 text-sm">{t.latest}: <span className="font-semibold" dir="ltr">{r.latestArrival}</span> · {t.margin(r.marginDays)}</p>
            </Box>
          )}
        </div>

        <details className="mt-5 text-sm text-stone-500">
          <summary className="cursor-pointer select-none">{t.adv}</summary>
          <label className="mt-3 block"><span className="mb-1 block">{t.min}</span>
            <input type="number" inputMode="numeric" min={1} max={100} className={inp} value={minPct} onChange={e => setMinPct(e.target.value)} /></label>
          <p className="mt-2 text-xs">{t.note}</p>
        </details>

        {(r.state === 'ok' || r.state === 'fail') && (
          <div className="mt-8 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-stone-400">{t.next}:</span>
            <Link href={`/${locale}/compliance`} className="text-orange-600 hover:underline">{t.label}</Link>
            <Link href={`/${locale}/tools/landed-cost-uae`} className="text-orange-600 hover:underline">{t.cost}</Link>
          </div>
        )}
      </div>
    </div>
  )
}

function Box({ tone, icon, title, children }: { tone: 'green' | 'red' | 'amber'; icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  const c = { green: 'border-emerald-200 bg-emerald-50 text-emerald-800', red: 'border-red-200 bg-red-50 text-red-800', amber: 'border-amber-200 bg-amber-50 text-amber-800' }[tone]
  return (
    <div className={`rounded-2xl border p-5 ${c}`}>
      <div className="flex items-center gap-2 text-lg font-semibold">{icon}{title}</div>
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}

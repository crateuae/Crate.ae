'use client'

// "Generate a compliant label" — turns the compliance data into a print-ready SVG
// artwork laid out with the UAE.S 9:2019 mandatory sections. Deterministic, no AI
// / no credit. Missing mandatory fields show as red placeholders so the importer
// knows what to add. Downloadable as SVG (vector) or PNG.
import { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, Download, ImageDown, X } from 'lucide-react'
import { buildLabelSVG, buildArabicStickerSVG, type LabelData } from '@/lib/label/compliant-label'
import { answersToQuery, EMIRATES, type Answers, type Emirate } from '@/lib/portal-router/rules'
import { useLeadGate } from '@/components/leadgate/LeadGateProvider'

// Product class (compliance checker) -> the Portal Router's answers, so the link opens pre-filled.
// The emirate is asked in the dialog (it is not known to the checker).
function routerQuery(productClass: string | undefined, emirate: Emirate): string {
  const supplement = productClass === 'dietary_supplement'
  const a: Answers = {
    category: supplement ? 'supplement' : 'food', emirate, imported: true,
    animal: productClass === 'meat',
    ecasWatch: ['beverage_general', 'beverage_energy', 'dairy'].includes(productClass ?? ''),
    claims: false,
  }
  return answersToQuery(a)
}

export default function LabelGenerator({ isAr, data }: { isAr: boolean; data: LabelData }) {
  const [open, setOpen] = useState(false)
  const t = isAr ? {
    cta: 'أنشئ ملصقاً مطابقاً', hint: 'ولّد فن ملصق جاهز للطباعة بأقسام UAE.S الإلزامية — مجاناً',
    title: 'ملصق مطابق (UAE.S 9:2019)', sub: 'الحقول الناقصة تظهر بالأحمر — أكملها قبل الطباعة.',
    svg: 'تنزيل SVG', png: 'تنزيل PNG', close: 'إغلاق',
    full: 'ملصق كامل', cond1: 'يلزمه اعتماد مسبق من الجهة', cond2: 'يُلصق قبل التصدير، وليس عند الوصول', cond3: 'لا تُكتب عليه التواريخ: تبقى مطبوعة على العبوة الأصلية (بحسب مصدر تجاري واحد، فالأحوط اتباعه)',
    cond4: 'بعد الوصول: ليس مساراً معتاداً. قد يكون التصحيح في مستودع مرتبط جمركياً ممكناً بعد احتجاز الشحنة، فاسأل مخلّصاً جمركياً', condH: 'قبل أن تطبعه', drag: 'اسحب المعاينة جانباً لرؤية الملصق كاملاً', route: 'اعرف جهة تسجيل منتجك وإمارتك', where: 'أين ستبيعه؟', sticker: 'ملصق عربي إضافي', stickerSub: 'الحقول العربية فقط، بلا تواريخ (تبقى على العبوة الأصلية). يلزمه اعتماد مسبق ويُلصق قبل التصدير. لا نترجم عنك: الناقص بالأحمر.',
  } : {
    cta: 'Generate a compliant label', hint: 'Produce print-ready label artwork with the mandatory UAE.S sections — free',
    title: 'Compliant label (UAE.S 9:2019)', sub: 'Missing fields show in red — complete them before printing.',
    svg: 'Download SVG', png: 'Download PNG', close: 'Close',
    full: 'Full label', cond1: 'It needs prior approval from the authority', cond2: 'It is applied before export, not on arrival', cond3: 'Dates are not written on it: they stay printed on the original pack (per one commercial source; safest to follow)',
    cond4: 'After arrival: not a standard route. Correction in a bonded warehouse may be possible after a detention, so ask a customs broker', condH: 'Before you print it', drag: 'Drag the preview sideways to see the whole label', route: 'Find out which authority registers your product', where: 'Where will you sell it?', sticker: 'Arabic add-on sticker', stickerSub: 'Arabic fields only, no dates (they stay on the original pack). Needs prior approval and is applied before export. We do not translate for you: missing fields show in red.',
  }
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="w-full rounded-2xl border border-orange-200 bg-gradient-to-b from-orange-50 to-white p-4 text-start hover:border-orange-300 hover:shadow-sm transition-all group"
        dir={isAr ? 'rtl' : 'ltr'}>
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-stone-800 text-white flex items-center justify-center group-hover:scale-105 transition-transform"><FileText className="w-5 h-5" /></span>
          <span className="flex-1">
            <span className="block text-sm font-semibold text-stone-800">{t.cta}</span>
            <span className="block text-xs text-stone-500 mt-0.5">{t.hint}</span>
          </span>
        </div>
      </button>
      {open && <LabelModal isAr={isAr} t={t} data={data} onClose={() => setOpen(false)} />}
    </>
  )
}

function LabelModal({ isAr, t, data, onClose }: { isAr: boolean; t: Record<string, string>; data: LabelData; onClose: () => void }) {
  const [mode, setMode] = useState<'full' | 'sticker'>('full')
  const [emirate, setEmirate] = useState<Emirate>('dubai')
  // On a phone the preview is wider than the screen: open it centred, not pinned to one edge.
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    el.scrollLeft = (getComputedStyle(el).direction === 'rtl' ? -1 : 1) * max / 2
  }, [mode])
  const build = mode === 'full' ? buildLabelSVG : buildArabicStickerSVG
  const svg = useMemo(() => build(data), [JSON.stringify(data), mode])
  // The same drawing, sized to its container for the preview; the download keeps the fixed size.
  const screenSvg = useMemo(() => build(data, { fluid: true }), [JSON.stringify(data), mode])
  const { gate } = useLeadGate()

  // Every download passes through the site-wide lead gate (signed in → direct; else email first).
  const download = (kind: 'svg' | 'png') => gate({
    kind: 'download',
    title: `ملصق مطابق ${kind.toUpperCase()}${data.product_name ? ` (${data.product_name})` : ''}`,
    category: 'مولّد الملصق المطابق',
    run: () => doDownload(kind),
  })

  const doDownload = (kind: 'svg' | 'png') => {
    if (kind === 'svg') {
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url; a.download = mode === 'full' ? 'compliant-label.svg' : 'arabic-sticker.svg'; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return
    }
    const img = new Image()
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    img.onload = () => {
      const scale = 2
      const canvas = document.createElement('canvas')
      canvas.width = img.width * scale; canvas.height = img.height * scale
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = mode === 'full' ? 'compliant-label.png' : 'arabic-sticker.png'; a.click()
    }
    img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/40 backdrop-blur-sm p-0 sm:p-4" onClick={onClose} dir={isAr ? 'rtl' : 'ltr'}>
      <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl shadow-xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white/90 backdrop-blur border-b border-stone-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-stone-800">{t.title}</h3>
            <p className="text-xs text-stone-500 mt-0.5">{mode === 'full' ? t.sub : t.stickerSub}</p>
          </div>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 p-1"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5">
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(['full', 'sticker'] as const).map(m => (
              <button key={m} onClick={() => setMode(m)} className={`rounded-xl border px-3 py-2 text-sm ${mode === m ? 'border-orange-400 bg-orange-50 text-orange-700' : 'border-stone-200 text-stone-600 hover:border-orange-200'}`}>{m === 'full' ? t.full : t.sticker}</button>
            ))}
          </div>
          {mode === 'sticker' && (
            <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">{t.condH}</p>
              <ul className="mt-1.5 list-disc space-y-1 ps-5">
                <li>{t.cond1}</li><li>{t.cond2}</li><li>{t.cond3}</li><li>{t.cond4}</li>
              </ul>
              <label className="mt-3 flex items-center gap-2">
                <span className="shrink-0">{t.where}</span>
                <select value={emirate} onChange={e => setEmirate(e.target.value as Emirate)} className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-sm text-stone-800">
                  {EMIRATES.map(e => <option key={e.key} value={e.key}>{isAr ? e.label.ar : e.label.en}</option>)}
                </select>
              </label>
              <a href={`/${isAr ? 'ar' : 'en'}/tools/product-registration-uae?${routerQuery(data.product_class, emirate)}`} className="mt-2.5 inline-block font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800">{t.route}</a>
            </div>
          )}
          {/* A print file is a fixed drawing: on a phone it scrolls sideways at a readable size
              instead of shrinking to 6 px type. The SVG pins its own direction, so the Arabic
              page's dir="rtl" cannot flip it. */}
          <div ref={scroller} className="rounded-2xl border border-stone-200 bg-stone-50 p-3 overflow-x-auto">
            <div className="mx-auto w-full min-w-[440px] sm:min-w-0 max-w-[480px]" dangerouslySetInnerHTML={{ __html: screenSvg }} />
          </div>
          <p className="sm:hidden mt-1.5 text-center text-xs text-stone-500">{t.drag}</p>
          <div className="flex items-center gap-2 mt-4">
            <button onClick={() => download('svg')} className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-stone-800 text-white text-sm font-semibold py-2.5 hover:bg-stone-700"><Download className="w-4 h-4" />{t.svg}</button>
            <button onClick={() => download('png')} className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 text-white text-sm font-semibold py-2.5 hover:bg-orange-600 shadow-sm shadow-orange-500/30"><ImageDown className="w-4 h-4" />{t.png}</button>
          </div>
        </div>
      </div>
    </div>
  )
}

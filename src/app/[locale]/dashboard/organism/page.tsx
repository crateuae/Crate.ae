'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  Activity, Brain, Eye, Hand, Zap, RefreshCw, Loader2, TrendingUp,
  CheckCircle2, Clock, ShieldCheck, Sparkles, Package, AlertCircle, Lightbulb, Telescope,
} from 'lucide-react'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Opp {
  id: string
  title: string
  title_ar: string | null
  source: string
  stage: string
  composite_score: number
  quality_score: number
  trend_score: number
  is_registered: boolean
  is_available_uae: boolean | null
  published_url: string | null
  views: number
  rfq_count: number
  deals_count: number
}

interface PipelineData {
  vitals: { total: number; sensed_today: number; moved_today: number; live_pages: number; deals_won: number }
  stage_counts: Record<string, number>
  brain: {
    version: number
    weights: Record<string, number>
    approve_threshold: number
    quality_threshold: number
    daily_publish_cap: number
    prediction_accuracy: number | null
  }
  approved_queue: Opp[]
  scored_held: Opp[]
  fresh: Opp[]
}

// ─── Stage config ────────────────────────────────────────────────────────────

const STAGES: { key: string; ar: string; en: string; Icon: typeof Eye; color: string }[] = [
  { key: 'sensed',     ar: 'مُكتشفة',    en: 'Sensed',     Icon: Eye,         color: 'text-sky-600 bg-sky-50' },
  { key: 'scored',     ar: 'مُقيّمة',     en: 'Scored',     Icon: Brain,       color: 'text-violet-600 bg-violet-50' },
  { key: 'approved',   ar: 'مُعتمدة',     en: 'Approved',   Icon: CheckCircle2,color: 'text-amber-600 bg-amber-50' },
  { key: 'published',  ar: 'منشورة',     en: 'Published',  Icon: Sparkles,    color: 'text-emerald-600 bg-emerald-50' },
  { key: 'capturing',  ar: 'تلتقط طلباً', en: 'Capturing',  Icon: TrendingUp,  color: 'text-teal-600 bg-teal-50' },
  { key: 'converting', ar: 'قيد التحويل', en: 'Converting', Icon: Zap,         color: 'text-orange-600 bg-orange-50' },
  { key: 'won',        ar: 'ربحت',       en: 'Won',        Icon: ShieldCheck, color: 'text-green-700 bg-green-100' },
]

const SOURCE_AR: Record<string, string> = {
  radar_discovery: 'اكتشاف — غير مسجّل',
  gap_alert: 'فجوة — مسجّل',
  product_trend: 'ترند منتج',
  manual: 'يدوي',
}
const SOURCE_EN: Record<string, string> = {
  radar_discovery: 'Discovery — unregistered',
  gap_alert: 'Gap — registered',
  product_trend: 'Product trend',
  manual: 'Manual',
}

export default function OrganismPage() {
  const { locale } = useParams()
  const isAr = locale === 'ar'
  const [data, setData] = useState<PipelineData | null>(null)
  const [loading, setLoading] = useState(true)
  const [pulsing, setPulsing] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [learning, setLearning] = useState(false)
  const [lastBeat, setLastBeat] = useState<string | null>(null)
  const [publishMsg, setPublishMsg] = useState<{ ok: boolean; msg: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/organism/pipeline', { cache: 'no-store' })
      setData(await res.json())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000) // live refresh every 30s
    return () => clearInterval(t)
  }, [load])

  async function pulse() {
    setPulsing(true)
    try {
      const res = await fetch('/api/organism/heartbeat', { method: 'GET', cache: 'no-store' })
      const json = await res.json()
      setLastBeat(
        isAr
          ? `حسّ ${json.sense?.created ?? 0} · قيّم ${json.score?.scored ?? 0} · اعتمد ${json.score?.approved ?? 0}`
          : `sensed ${json.sense?.created ?? 0} · scored ${json.score?.scored ?? 0} · approved ${json.score?.approved ?? 0}`
      )
      await load()
    } finally {
      setPulsing(false)
    }
  }

  async function publish() {
    setPublishing(true)
    setPublishMsg(null)
    try {
      const res = await fetch('/api/organism/publish', { method: 'GET', cache: 'no-store' })
      const json = await res.json()
      const pub = json.published ?? 0
      const blocked = json.blocked ?? 0
      const capReached = json.cap_reached ?? false
      setPublishMsg({
        ok: pub > 0 || capReached,
        msg: isAr
          ? pub > 0
            ? `✓ نُشرت ${pub} صفحة${blocked > 0 ? ` · حُجب ${blocked} (لم تجتز بوابة الجودة)` : ''}`
            : capReached
              ? 'وصلت حدّ اليوم — ستُنشر المزيد غداً تلقائياً'
              : `لا شيء جاهز للنشر (طابور الاعتماد فارغ)`
          : pub > 0
            ? `✓ Published ${pub} page${blocked > 0 ? ` · ${blocked} blocked (quality gate)` : ''}`
            : capReached
              ? 'Daily cap reached — more will publish tomorrow automatically'
              : 'Nothing ready (approved queue empty)',
      })
      await load()
    } catch {
      setPublishMsg({ ok: false, msg: isAr ? 'خطأ في الاتصال' : 'Connection error' })
    } finally {
      setPublishing(false)
      setTimeout(() => setPublishMsg(null), 8000)
    }
  }

  async function learn() {
    setLearning(true)
    try {
      const res = await fetch('/api/organism/learn', { method: 'GET', cache: 'no-store' })
      const json = await res.json()
      const l = json.learn ?? {}
      setLastBeat(
        l.status === 'relearned'
          ? (isAr
              ? `تعلّم ✓ نسخة ${l.new_version} · دقة ${Math.round((l.prediction_accuracy ?? 0) * 100)}% · التقط ${json.capture?.updated ?? 0}`
              : `learned ✓ v${l.new_version} · acc ${Math.round((l.prediction_accuracy ?? 0) * 100)}% · captured ${json.capture?.updated ?? 0}`)
          : (isAr
              ? `بيانات غير كافية للتعلّم (${l.sample ?? 0}) · التقط ${json.capture?.updated ?? 0}`
              : `insufficient data (${l.sample ?? 0}) · captured ${json.capture?.updated ?? 0}`)
      )
      await load()
    } finally {
      setLearning(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 text-gray-400">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    )
  }

  const v = data?.vitals
  const sc = data?.stage_counts ?? {}

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <Activity className="w-7 h-7 text-emerald-600" />
            <span className="absolute -top-1 -end-1 w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-gray-900 break-words">{isAr ? 'المحرك الآلي' : 'Automation engine'}</h1>
            <p className="text-xs text-gray-500">
              {isAr ? 'الكائن ذاتي النمو — نبضٌ حيّ كل 6 ساعات' : 'Autonomous growth organism — live pulse every 6h'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={pulse} disabled={pulsing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-60 transition-colors">
            {pulsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            {isAr ? 'نبضة الآن' : 'Pulse now'}
          </button>
          <button onClick={publish} disabled={publishing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 disabled:opacity-60 transition-colors">
            {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hand className="w-4 h-4" />}
            {isAr ? 'نشر الطابور' : 'Publish queue'}
          </button>
          <button onClick={learn} disabled={learning}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 disabled:opacity-60 transition-colors">
            {learning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            {isAr ? 'تعلّم الآن' : 'Learn now'}
          </button>
        </div>
      </div>

      {lastBeat && (
        <div className="mb-3 text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl px-3 py-2 break-words">
          {isAr ? 'آخر نبضة: ' : 'Last beat: '}{lastBeat}
        </div>
      )}
      {publishing && (
        <div className="mb-3 text-xs bg-orange-50 text-orange-700 border border-orange-200 rounded-xl px-3 py-2 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
          {isAr ? 'جارٍ النشر — يولّد الكائن المحتوى بـ Claude (≈ 30 ث)…' : 'Publishing — organism generating content with Claude (≈ 30s)…'}
        </div>
      )}
      {publishMsg && (
        <div className={`mb-3 text-xs border rounded-xl px-3 py-2 break-words ${publishMsg.ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
          {publishMsg.msg}
        </div>
      )}

      {/* ── Recommendations: what to do next for each stage ── */}
      {data && (() => {
        const sc = data.stage_counts; const b = data.brain
        const TONE: Record<string, string> = {
          sky: 'bg-sky-50 border-sky-200 text-sky-700', amber: 'bg-amber-50 border-amber-200 text-amber-700',
          emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700', violet: 'bg-violet-50 border-violet-200 text-violet-700',
          gray: 'bg-gray-50 border-gray-200 text-gray-600',
        }
        type Rec = { txt: string; tone: keyof typeof TONE; action?: React.ReactNode }
        const recs: Rec[] = []
        if ((data.vitals.total ?? 0) === 0)
          recs.push({ tone: 'sky', txt: isAr ? 'لا فرص بعد — افتح «الاكتشاف» وشغّل مسحاً شاملاً لتغذية الحسّ' : 'No opportunities — run a Discovery full scan',
            action: <Link href={`/${locale}/dashboard/discovery`} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-bold"><Telescope className="w-3 h-3" />{isAr ? 'الاكتشاف' : 'Discovery'}</Link> })
        if ((sc.sensed ?? 0) > 0)
          recs.push({ tone: 'emerald', txt: isAr ? `${sc.sensed} فرصة مُكتشفة لم تُقيّم بعد` : `${sc.sensed} sensed, not scored`,
            action: <button onClick={pulse} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"><Zap className="w-3 h-3" />{isAr ? 'نبضة' : 'Pulse'}</button> })
        if ((sc.approved ?? 0) > 0)
          recs.push({ tone: 'amber', txt: isAr ? `طابور الاعتماد: ${sc.approved} جاهزة — انشرها كصفحات SEO حيّة (3/مرة)` : `${sc.approved} approved — publish (3/run)`,
            action: <button onClick={publish} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-600 text-white text-[11px] font-bold"><Hand className="w-3 h-3" />{isAr ? 'نشر' : 'Publish'}</button> })
        if ((sc.scored ?? 0) > 0)
          recs.push({ tone: 'gray', txt: isAr ? `تحت العتبة: ${sc.scored} قيد المراقبة — اتركها تنضج، أو اخفض عتبة الاعتماد (الآن ${b.approve_threshold}) إن كانت صارمة` : `${sc.scored} below gate — watch, or lower approve_threshold (${b.approve_threshold})` })
        if ((sc.published ?? 0) > 0 && b.prediction_accuracy == null)
          recs.push({ tone: 'violet', txt: isAr ? 'صفحات منشورة — شغّل «تعلّم» لمعايرة العقل من الزيارات الحقيقية' : 'Published pages — run Learn to calibrate the brain',
            action: <button onClick={learn} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 text-white text-[11px] font-bold"><Brain className="w-3 h-3" />{isAr ? 'تعلّم' : 'Learn'}</button> })
        if (recs.length === 0)
          recs.push({ tone: 'emerald', txt: isAr ? 'كل شيء متوازن — الكائن يعمل تلقائياً كل يوم' : 'All balanced — the organism runs daily' })
        return (
          <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 mb-6">
            <h2 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2"><Lightbulb className="w-4 h-4 shrink-0 text-amber-500" />{isAr ? 'ماذا أفعل الآن؟ — توصيات لكل مرحلة' : 'What to do next'}</h2>
            <div className="space-y-2">
              {recs.map((r, i) => (
                <div key={i} className={`flex flex-wrap items-center justify-between gap-2 sm:gap-3 border rounded-xl px-3 py-2.5 ${TONE[r.tone]}`}>
                  <span className="text-xs font-medium min-w-0 flex-1 basis-48 break-words">{r.txt}</span>
                  {r.action && <div className="flex-shrink-0">{r.action}</div>}
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {/* Vitals */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
        {[
          { label_ar: 'إجمالي الفرص', label_en: 'Total', val: v?.total ?? 0, Icon: Package },
          { label_ar: 'حُسّت اليوم', label_en: 'Sensed today', val: v?.sensed_today ?? 0, Icon: Eye },
          { label_ar: 'تحرّكت اليوم', label_en: 'Moved today', val: v?.moved_today ?? 0, Icon: Activity },
          { label_ar: 'صفحات حيّة', label_en: 'Live pages', val: v?.live_pages ?? 0, Icon: Sparkles },
          { label_ar: 'صفقات', label_en: 'Deals won', val: v?.deals_won ?? 0, Icon: ShieldCheck },
        ].map((c, i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-2xl p-4">
            <c.Icon className="w-4 h-4 text-gray-400 mb-2" />
            <div className="text-2xl font-black text-gray-900">{c.val}</div>
            <div className="text-xs text-gray-500 break-words">{isAr ? c.label_ar : c.label_en}</div>
          </div>
        ))}
      </div>

      {/* Pipeline flow */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 mb-6 min-w-0">
        <h2 className="text-sm font-bold text-gray-700 mb-4">{isAr ? 'خط الأنابيب' : 'The Pipeline'}</h2>
        <div className="flex items-stretch gap-2 overflow-x-auto pb-2">
          {STAGES.map((s, i) => (
            <div key={s.key} className="flex items-center gap-2 flex-shrink-0">
              <div className={`rounded-xl px-3 py-3 min-w-[88px] text-center ${s.color}`}>
                <s.Icon className="w-4 h-4 mx-auto mb-1" />
                <div className="text-xl font-black">{sc[s.key] ?? 0}</div>
                <div className="text-[10px] font-medium opacity-80 whitespace-nowrap">{isAr ? s.ar : s.en}</div>
              </div>
              {i < STAGES.length - 1 && (
                <div className={`text-gray-300 ${isAr ? 'rotate-180' : ''}`}>→</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Brain */}
      {data?.brain && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="w-4 h-4 text-violet-600" />
            <h2 className="text-sm font-bold text-gray-700">
              {isAr ? `العقل — نسخة ${data.brain.version}` : `Brain — v${data.brain.version}`}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {Object.entries(data.brain.weights).map(([k, w]) => (
              <span key={k} className="text-xs bg-violet-50 text-violet-700 border border-violet-200 rounded-full px-2.5 py-1 break-all">
                {k}: {(w * 100).toFixed(0)}%
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-500">
            <span><ShieldCheck className="w-3 h-3 inline me-1" />{isAr ? 'عتبة الاعتماد' : 'Approve'}: {data.brain.approve_threshold}</span>
            <span>{isAr ? 'عتبة الجودة' : 'Quality'}: {data.brain.quality_threshold}</span>
            <span>{isAr ? 'سقف يومي' : 'Daily cap'}: {data.brain.daily_publish_cap}</span>
            {data.brain.prediction_accuracy != null && (
              <span className="text-violet-600 font-bold">
                {isAr ? 'دقة التنبؤ' : 'Prediction acc'}: {Math.round(data.brain.prediction_accuracy * 100)}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* Approved queue — waiting for the hands */}
      <OppList
        isAr={isAr}
        title={isAr ? 'طابور الاعتماد — جاهزة للنشر' : 'Approved queue — ready to publish'}
        Icon={Hand}
        empty={isAr ? 'لا فرص معتمدة بعد — شغّل نبضة' : 'No approved opportunities yet — run a pulse'}
        opps={data?.approved_queue ?? []}
        accent="amber"
      />

      <div className="h-4" />

      {/* Held — below the gate */}
      <OppList
        isAr={isAr}
        title={isAr ? 'تحت العتبة — مراقبة' : 'Below the gate — watching'}
        Icon={Clock}
        empty={isAr ? 'لا شيء' : 'Nothing'}
        opps={data?.scored_held ?? []}
        accent="gray"
      />
    </div>
  )
}

// ─── Opportunity list ────────────────────────────────────────────────────────

function OppCard({ o, isAr, accent, onPublish, onDismiss }: {
  o: Opp; isAr: boolean; accent: 'amber' | 'gray'
  onPublish?: (id: string) => void; onDismiss?: (id: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const scoreColor = o.composite_score >= 70 ? 'text-emerald-600' : o.composite_score >= 55 ? 'text-amber-600' : 'text-gray-500'
  const name = isAr ? (o.title_ar || o.title) : o.title

  async function handlePublish() {
    setBusy(true)
    try {
      const r = await fetch('/api/organism/publish', { method: 'GET', cache: 'no-store' })
      const j = await r.json()
      if (j.published > 0 && onPublish) onPublish(o.id)
    } finally { setBusy(false) }
  }
  async function handleDismiss() {
    setBusy(true)
    try {
      await fetch('/api/organism/pipeline', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: o.id, stage: 'dismissed' }),
      })
      if (onDismiss) onDismiss(o.id)
    } finally { setBusy(false) }
  }

  return (
    <div className={`border rounded-2xl p-4 ${accent === 'amber' ? 'border-amber-200 bg-amber-50/40' : 'border-gray-200 bg-white'}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="font-bold text-sm text-gray-900 leading-snug break-words">{name}</div>
          <div className="text-[11px] text-gray-400 mt-0.5">{(isAr ? SOURCE_AR : SOURCE_EN)[o.source] ?? o.source}</div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0 text-end">
          <span className={`text-xl font-black ${scoreColor}`}>{o.composite_score}</span>
          <span className="text-[10px] text-gray-400">{isAr ? 'نقطة' : 'score'}</span>
        </div>
      </div>

      {/* Score bars */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { l: isAr ? 'الترند' : 'Trend',   v: o.trend_score,     c: 'bg-blue-200' },
          { l: isAr ? 'الجودة' : 'Quality', v: o.quality_score,   c: 'bg-violet-200' },
          { l: isAr ? 'الفجوة' : 'Gap',     v: o.composite_score, c: 'bg-amber-200' },
        ].map(m => (
          <div key={m.l} className="text-center">
            <div className="text-[10px] text-gray-400 mb-0.5">{m.l}</div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${m.c}`} style={{ width: `${m.v}%` }} />
            </div>
            <div className="text-[10px] font-bold text-gray-600 mt-0.5">{m.v}</div>
          </div>
        ))}
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {o.is_available_uae === false && (
          <span className="text-[10px] bg-emerald-100 text-emerald-700 rounded-full px-1.5 py-0.5">
            {isAr ? '🚪 فرصة دخول' : '🚪 Entry opportunity'}
          </span>
        )}
        {!o.is_registered && (
          <span className="text-[10px] bg-blue-100 text-blue-700 rounded-full px-1.5 py-0.5">
            {isAr ? '📋 غير مسجّل' : '📋 Not registered'}
          </span>
        )}
        {o.views > 0 && (
          <span className="text-[10px] bg-gray-100 text-gray-600 rounded-full px-1.5 py-0.5">
            👁 {o.views}
          </span>
        )}
        {o.published_url && (
          <Link href={o.published_url} target="_blank"
            className="text-[10px] bg-emerald-600 text-white rounded-full px-1.5 py-0.5 flex items-center gap-0.5">
            {isAr ? '🌐 منشور' : '🌐 Live'}
          </Link>
        )}
      </div>

      {/* Actions */}
      {accent === 'amber' && (
        <div className="flex gap-2">
          <button onClick={handlePublish} disabled={busy}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 disabled:opacity-50 transition-colors">
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Hand className="w-3 h-3" />}
            {isAr ? 'نشر' : 'Publish'}
          </button>
          <button onClick={handleDismiss} disabled={busy}
            className="px-3 py-1.5 rounded-xl border border-gray-200 text-gray-500 text-xs font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors">
            {isAr ? 'تجاوز' : 'Skip'}
          </button>
        </div>
      )}
    </div>
  )
}

function OppList({ isAr, title, Icon, empty, opps, accent, onRefresh }: {
  isAr: boolean; title: string; Icon: typeof Eye; empty: string
  opps: Opp[]; accent: 'amber' | 'gray'; onRefresh?: () => void
}) {
  const [list, setList] = useState(opps)
  useEffect(() => { setList(opps) }, [opps])

  const remove = (id: string) => setList(prev => prev.filter(o => o.id !== id))

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Icon className={`w-4 h-4 ${accent === 'amber' ? 'text-amber-600' : 'text-gray-400'}`} />
        <h2 className="text-sm font-bold text-gray-700">{title}</h2>
        <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">{list.length}</span>
        {onRefresh && (
          <button onClick={onRefresh} className="ms-auto text-gray-400 hover:text-gray-600">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {list.length === 0 ? (
        <p className="text-xs text-gray-400 py-6 text-center flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4" />{empty}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {list.map(o => (
            <OppCard key={o.id} o={o} isAr={isAr} accent={accent}
              onPublish={accent === 'amber' ? (id) => { remove(id); onRefresh?.() } : undefined}
              onDismiss={accent === 'amber' ? remove : undefined}
            />
          ))}
        </div>
      )}
    </div>
  )
}

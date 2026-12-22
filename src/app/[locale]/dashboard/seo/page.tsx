'use client'
import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { TrendingUp, Search, MousePointerClick, Eye, Zap, RefreshCw, ChevronUp, ChevronDown, Minus, ExternalLink, CheckCircle2, XCircle, Activity, Loader2 } from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

interface GscRow {
  key: string
  clicks: number
  impressions: number
  ctr: number
  position: number
  opportunity?: number
}

interface GscData {
  rows: GscRow[]
  quickWins: GscRow[]
  startDate: string
  endDate: string
  total: { clicks: number; impressions: number; avgCtr: number; avgPos: number }
  error?: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmt  = (n: number) => n.toLocaleString('en-US')
const fmtP = (n: number) => `${n.toFixed(1)}`

function posColor(p: number) {
  if (p <= 3)  return 'text-emerald-600 font-black'
  if (p <= 10) return 'text-blue-600 font-bold'
  if (p <= 20) return 'text-amber-600 font-semibold'
  return 'text-slate-400'
}

function posBadge(p: number) {
  if (p <= 3)  return 'bg-emerald-100 text-emerald-700'
  if (p <= 10) return 'bg-blue-100 text-blue-700'
  if (p <= 20) return 'bg-amber-100 text-amber-700'
  return 'bg-slate-100 text-slate-500'
}

function PosIcon({ p }: { p: number }) {
  if (p <= 3)  return <ChevronUp className="w-3 h-3 text-emerald-500"/>
  if (p <= 10) return <Minus className="w-3 h-3 text-blue-400"/>
  return <ChevronDown className="w-3 h-3 text-amber-400"/>
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, sub, color }: {
  icon: React.FC<{ className?: string }>
  label: string; value: string; sub?: string; color: string
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 space-y-2 min-w-0">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="w-4 h-4"/>
      </div>
      <div className="text-xl sm:text-2xl font-black text-slate-800 tabular-nums truncate">{value}</div>
      <div className="text-xs text-slate-400 leading-tight">{label}</div>
      {sub && <div className="text-[10px] text-slate-300 leading-tight">{sub}</div>}
    </div>
  )
}

// ─── Table ────────────────────────────────────────────────────────────────────

type SortKey = 'clicks' | 'impressions' | 'ctr' | 'position' | 'opportunity'

function DataTable({ rows, dim, showOpportunity, isAr }: {
  rows: GscRow[]; dim: 'query' | 'page'; showOpportunity?: boolean; isAr: boolean
}) {
  const [sort, setSort] = useState<SortKey>(showOpportunity ? 'opportunity' : 'clicks')
  const [asc, setAsc]   = useState(false)
  const [search, setSearch] = useState('')

  function toggleSort(k: SortKey) {
    if (sort === k) setAsc(a => !a)
    else { setSort(k); setAsc(false) }
  }

  const filtered = rows
    .filter(r => !search || r.key.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const v = (a[sort] ?? 0) - (b[sort] ?? 0)
      return asc ? v : -v
    })

  const Th = ({ k, label }: { k: SortKey; label: string }) => (
    <th onClick={() => toggleSort(k)}
      className="px-3 py-2.5 text-[11px] font-bold text-slate-500 text-end cursor-pointer hover:text-slate-700 whitespace-nowrap select-none">
      <span className="flex items-center justify-end gap-1">
        {label}
        {sort === k && (asc ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>)}
      </span>
    </th>
  )

  const pagePath = (url: string) => {
    try { return new URL(url).pathname } catch { return url }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3">
        <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0"/>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder={dim === 'query' ? (isAr ? 'بحث في الكلمات المفتاحية...' : 'Search keywords...') : (isAr ? 'بحث في الصفحات...' : 'Search pages...')}
          className="flex-1 min-w-0 py-2 text-sm focus:outline-none" dir="ltr"/>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-3 py-2.5 text-[11px] font-bold text-slate-500 text-start">#</th>
              <th className="px-3 py-2.5 text-[11px] font-bold text-slate-500 text-start">
                {dim === 'query' ? (isAr ? 'الكلمة المفتاحية' : 'Keyword') : (isAr ? 'الصفحة' : 'Page')}
              </th>
              <Th k="position"    label={isAr ? 'الترتيب' : 'Position'}/>
              <Th k="impressions" label={isAr ? 'ظهور' : 'Impressions'}/>
              <Th k="clicks"      label={isAr ? 'نقرات' : 'Clicks'}/>
              <Th k="ctr"         label="CTR%"/>
              {showOpportunity && <Th k="opportunity" label={isAr ? 'فرصة' : 'Opportunity'}/>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.slice(0, 100).map((r, i) => (
              <tr key={r.key} className="hover:bg-slate-50 transition-colors">
                <td className="px-3 py-2.5 text-[11px] text-slate-300 tabular-nums">{i + 1}</td>
                <td className="px-3 py-2.5 max-w-[280px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm text-slate-700 truncate font-medium min-w-0" dir="ltr">
                      {dim === 'page' ? pagePath(r.key) : r.key}
                    </span>
                    {dim === 'page' && (
                      <a href={r.key} target="_blank" rel="noopener noreferrer"
                        className="flex-shrink-0 text-slate-300 hover:text-orange-500 transition-colors">
                        <ExternalLink className="w-3 h-3"/>
                      </a>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-end">
                  <span className={`inline-flex items-center gap-0.5 text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${posBadge(r.position)}`}>
                    <PosIcon p={r.position}/>
                    {fmtP(r.position)}
                  </span>
                </td>
                <td className={`px-3 py-2.5 text-end text-sm tabular-nums text-slate-600`}>{fmt(r.impressions)}</td>
                <td className="px-3 py-2.5 text-end text-sm font-bold tabular-nums text-slate-800">{fmt(r.clicks)}</td>
                <td className="px-3 py-2.5 text-end text-sm tabular-nums text-slate-500">{fmtP(r.ctr)}%</td>
                {showOpportunity && (
                  <td className="px-3 py-2.5 text-end">
                    <span className="text-xs font-black text-orange-600 tabular-nums">{fmt(r.opportunity ?? 0)}</span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="text-center py-8 text-sm text-slate-400">{isAr ? 'لا توجد نتائج' : 'No results'}</div>
        )}
      </div>
      <p className="text-[10px] text-slate-300">{filtered.length} {isAr ? 'نتيجة' : 'results'}</p>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────

type Tab = 'quickwins' | 'keywords' | 'pages'

// ─── Google Analytics panel ─────────────────────────────────────────────────

interface GaData {
  configured: boolean
  totals?: { users: number; pageviews: number; sessions: number }
  pages?: { path: string; users: number; pageviews: number; sessions: number }[]
  error?: string
}

function GaPanel({ range, isAr }: { range: number; isAr: boolean }) {
  const [ga, setGa] = useState<GaData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/admin/ga?range=${range}`).then(r => r.json()).then(setGa).catch(() => setGa(null)).finally(() => setLoading(false))
  }, [range])

  if (loading) return <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 flex justify-center"><RefreshCw className="w-5 h-5 animate-spin text-slate-300" /></div>

  if (!ga?.configured) return (
    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-blue-700 space-y-1 break-words">
      <p className="font-bold">{isAr ? '📊 Google Analytics غير مُفعّل بعد' : '📊 Google Analytics is not set up yet'}</p>
      {isAr ? (<>
      <p>1. أنشئ خاصية <strong>GA4</strong> وانسخ <strong>Property ID</strong> الرقمي.</p>
      <p>2. في GA4 → Admin → Property Access → أضف بريد الـ Service Account (نفس GSC) كـ <strong>Viewer</strong>.</p>
      <p>3. في Vercel أضف <strong>GA4_PROPERTY_ID</strong> = المعرّف الرقمي → أعد النشر.</p>
      </>) : (<>
      <p>1. Create a <strong>GA4</strong> property and copy its numeric <strong>Property ID</strong>.</p>
      <p>2. In GA4 → Admin → Property Access → add the Service Account email (same as GSC) as <strong>Viewer</strong>.</p>
      <p>3. In Vercel add <strong>GA4_PROPERTY_ID</strong> = the numeric ID → redeploy.</p>
      </>)}
    </div>
  )

  if (ga.error) return (
    <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-600 break-words">GA: {ga.error}</div>
  )

  const t = ga.totals!
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard icon={Eye} label={isAr ? 'مستخدمون نشطون' : 'Active users'} value={fmt(t.users)} sub={isAr ? `آخر ${range} يوم` : `Last ${range} days`} color="bg-blue-100 text-blue-600" />
        <StatCard icon={MousePointerClick} label={isAr ? 'مشاهدات الصفحات' : 'Page views'} value={fmt(t.pageviews)} sub="Analytics" color="bg-emerald-100 text-emerald-600" />
        <StatCard icon={TrendingUp} label={isAr ? 'الجلسات' : 'Sessions'} value={fmt(t.sessions)} sub="Analytics" color="bg-violet-100 text-violet-600" />
      </div>
      {ga.pages && ga.pages.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="text-xs font-black text-slate-700 mb-2">{isAr ? 'أكثر الصفحات زيارةً (GA4)' : 'Most visited pages (GA4)'}</h3>
          <div className="space-y-1">
            {ga.pages.slice(0, 8).map((p, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-50 last:border-0">
                <span className="text-slate-600 truncate font-mono text-[11px] min-w-0" dir="ltr">{p.path}</span>
                <span className="text-slate-400 flex-shrink-0 whitespace-nowrap">{fmt(p.pageviews)} {fmt(p.users)}👤</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Live, automatic technical SEO/AEO health — self-checks every asset we ship
// (sitemap, robots+AI crawlers, llms.txt, RSS, IndexNow, schema, headers).
interface HealthCheck { name: string; ok: boolean; detail: string; group: string }
function HealthPanel({ isAr }: { isAr: boolean }) {
  const [d, setD] = useState<{ checks: HealthCheck[]; score: number; total: number; checked_at: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(() => {
    setLoading(true)
    fetch('/api/admin/seo-health', { cache: 'no-store' }).then(r => r.json()).then(setD).catch(() => {}).finally(() => setLoading(false))
  }, [])
  useEffect(() => { load() }, [load])

  const pct = d ? Math.round(d.score / d.total * 100) : 0
  const bar = pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <h2 className="text-sm font-black text-slate-800 flex items-center gap-2 min-w-0"><Activity className="w-4 h-4 text-orange-500 shrink-0" />{isAr ? 'الصحة التقنية (SEO/AEO) — فحص تلقائي حيّ' : 'Technical health (SEO/AEO) — live automatic check'}</h2>
        <button onClick={load} disabled={loading} className="shrink-0 p-1 text-slate-400 hover:text-slate-600"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /></button>
      </div>
      {!d ? (
        <div className="py-6 flex justify-center text-slate-300"><Loader2 className="w-5 h-5 animate-spin" /></div>
      ) : (
        <>
          <div className="flex items-center gap-3 mb-3">
            <div className="text-2xl font-black text-slate-900 tabular-nums shrink-0">{d.score}/{d.total}</div>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full ${bar} rounded-full transition-all`} style={{ width: `${pct}%` }} /></div>
            <span className="text-xs text-slate-400 shrink-0">{pct}%</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
            {d.checks.map((c, i) => (
              <div key={i} className="flex items-center gap-2 text-xs py-1 min-w-0">
                {c.ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
                <span className="font-semibold text-slate-700 min-w-0 truncate">{c.name}</span>
                <span className="text-slate-400 ms-auto truncate max-w-[45%] min-w-0 text-end">{c.detail}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-slate-300 break-words">{isAr ? 'فحص مباشر لكل ما نُشِر · آخر فحص: ' : 'Live check of everything published · Last check: '}{new Date(d.checked_at).toLocaleString(isAr ? 'ar-AE' : 'en-AE')}</p>
        </>
      )}
    </div>
  )
}

export default function SeoPage() {
  const isAr = ((useParams().locale as string) || 'ar') === 'ar'
  const [range, setRange]   = useState(28)
  const [data, setData]     = useState<GscData | null>(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab]       = useState<Tab>('quickwins')
  const [error, setError]   = useState<string | null>(null)

  const load = useCallback(async (r: number) => {
    setLoading(true); setError(null)
    try {
      const [qRes, pRes] = await Promise.all([
        fetch(`/api/admin/gsc?range=${r}&type=query`),
        fetch(`/api/admin/gsc?range=${r}&type=page`),
      ])
      const [qData, pData] = await Promise.all([qRes.json(), pRes.json()])
      if (qData.error) throw new Error(qData.error)
      setData({ ...qData, pages: pData.rows, pageQuickWins: pData.quickWins })
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : (isAr ? 'خطأ في الاتصال' : 'Connection error'))
    } finally { setLoading(false) }
  }, [isAr])

  useEffect(() => { load(range) }, [load, range])

  const extData = data as (GscData & { pages?: GscRow[]; pageQuickWins?: GscRow[] }) | null

  const TABS: { k: Tab; label: string; icon: React.FC<{className?:string}> }[] = [
    { k: 'quickwins', label: isAr ? 'فرص سريعة 🎯' : 'Quick wins 🎯', icon: Zap },
    { k: 'keywords',  label: isAr ? 'الكلمات المفتاحية' : 'Keywords', icon: Search },
    { k: 'pages',     label: isAr ? 'الصفحات' : 'Pages', icon: TrendingUp },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-5 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-black text-slate-800 break-words">SEO — Search Console + Analytics</h1>
          {data && (
            <p className="text-xs text-slate-400 mt-0.5">{data.startDate} → {data.endDate}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {([7, 28, 90] as const).map(r => (
            <button key={r} onClick={() => { setRange(r); load(r) }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${range === r ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'}`}>
              {r} {isAr ? 'يوم' : 'days'}
            </button>
          ))}
          <button onClick={() => load(range)} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}/>
          </button>
        </div>
      </div>

      {/* Live technical SEO/AEO health — everything we ship, auto-verified */}
      <HealthPanel isAr={isAr} />

      {/* Google Analytics (GA4) */}
      <GaPanel range={range} isAr={isAr} />

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-2">
          <p className="text-sm font-bold text-red-700">{isAr ? 'خطأ في الاتصال بـ Google Search Console' : 'Could not connect to Google Search Console'}</p>
          <p className="text-xs text-red-500 font-mono break-all" dir="ltr">{error}</p>
          <div className="bg-white rounded-xl p-3 space-y-1 text-xs text-slate-600 break-words">
            <p className="font-bold text-slate-700 mb-2">{isAr ? 'خطوات الإعداد المطلوبة في Vercel:' : 'Setup steps needed in Vercel:'}</p>
            {isAr ? (<>
            <p>1. افتح <strong>Google Cloud Console</strong> → أنشئ مشروع → فعّل <strong>Search Console API</strong></p>
            <p>2. أنشئ <strong>Service Account</strong> → حمّل JSON Key</p>
            <p>3. افتح <strong>Search Console</strong> → Settings → Users → أضف بريد الـ Service Account كـ <strong>Owner</strong></p>
            <p>4. أضف هذه المتغيرات في <strong>Vercel → Settings → Environment Variables</strong>:</p>
            </>) : (<>
            <p>1. Open <strong>Google Cloud Console</strong> → create a project → enable <strong>Search Console API</strong></p>
            <p>2. Create a <strong>Service Account</strong> → download the JSON key</p>
            <p>3. Open <strong>Search Console</strong> → Settings → Users → add the Service Account email as <strong>Owner</strong></p>
            <p>4. Add these variables in <strong>Vercel → Settings → Environment Variables</strong>:</p>
            </>)}
            <div className="bg-slate-50 rounded-lg p-2 font-mono text-[10px] space-y-1 mt-1 break-all" dir="ltr">
              <p>GSC_SERVICE_ACCOUNT_EMAIL = <em>xxx@project.iam.gserviceaccount.com</em></p>
              <p>GSC_PRIVATE_KEY = <em>-----BEGIN RSA PRIVATE KEY-----\n...</em></p>
              <p>GSC_SITE_URL = <em>https://www.crate.ae</em></p>
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      {data && !error && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={MousePointerClick} label={isAr ? 'إجمالي النقرات' : 'Total clicks'}    value={fmt(data.total.clicks)}
              sub={isAr ? `آخر ${range} يوم` : `Last ${range} days`} color="bg-orange-100 text-orange-600"/>
            <StatCard icon={Eye}              label={isAr ? 'إجمالي الظهور' : 'Total impressions'}      value={fmt(data.total.impressions)}
              sub={isAr ? 'مرات الظهور في جوجل' : 'Times shown in Google'} color="bg-blue-100 text-blue-600"/>
            <StatCard icon={TrendingUp}       label={isAr ? 'متوسط CTR' : 'Average CTR'}          value={`${data.total.avgCtr}%`}
              sub={isAr ? 'نسبة النقر للظهور' : 'Clicks per impression'} color="bg-emerald-100 text-emerald-600"/>
            <StatCard icon={Search}           label={isAr ? 'متوسط الترتيب' : 'Average position'}      value={`#${data.total.avgPos}`}
              sub={isAr ? 'المركز في نتائج جوجل' : 'Position in Google results'} color="bg-purple-100 text-purple-600"/>
          </div>

          {/* Quick wins summary banner */}
          {data.quickWins.length > 0 && (
            <div className="bg-gradient-to-r rtl:bg-gradient-to-l from-orange-50 to-amber-50 border border-orange-200 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <Zap className="w-5 h-5 text-orange-500"/>
              </div>
              <div className="min-w-0">
                <p className="font-black text-orange-800 text-sm break-words">
                  {data.quickWins.length} {isAr ? 'فرصة سريعة — كلمات تظهر في مراكز 4-20 بظهور عالٍ' : 'quick wins — keywords in positions 4-20 with high impressions'}
                </p>
                <p className="text-xs text-orange-600 mt-1 leading-relaxed">
                  {isAr ? (<>
                  تحسين هذه الكلمات بمحتوى أقوى سيُحرّكها للمراكز الأولى ويضاعف النقرات تلقائياً — مبدأ كرة الثلج.
                  الكلمة في المركز 1 تحصل على ~28% CTR مقابل 2-3% في المركز 10.
                  </>) : (<>
                  Stronger content for these keywords will move them to the top positions and grow clicks on its own — the snowball effect.
                  Position 1 gets about 28% CTR, against 2-3% at position 10.
                  </>)}
                </p>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="flex border-b border-slate-100 overflow-x-auto">
              {TABS.map(t => (
                <button key={t.k} onClick={() => setTab(t.k)}
                  className={`flex items-center gap-1.5 shrink-0 whitespace-nowrap px-3 sm:px-4 py-3 text-sm font-bold transition-colors border-b-2 ${
                    tab === t.k ? 'border-orange-500 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
                  <t.icon className="w-3.5 h-3.5"/>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="p-3 sm:p-4">
              {tab === 'quickwins' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {isAr ? (<>
                    <strong>الفرص السريعة</strong> = كلمات مفتاحية تظهر في مراكز 4-20 مع ظهور عالٍ.
                    تحسين صفحاتها بمحتوى أكثر تفصيلاً وعناوين H2 تحتوي الكلمة سيرفعها للمراكز 1-3.
                    عمود <strong>"فرصة"</strong> = عدد الزيارات المحتملة المهدرة يومياً.
                    </>) : (<>
                    <strong>Quick wins</strong> = keywords in positions 4-20 with high impressions.
                    More detailed content and H2 headings that contain the keyword will lift these pages to positions 1-3.
                    The <strong>&quot;Opportunity&quot;</strong> column = estimated visits missed per day.
                    </>)}
                  </p>
                  <DataTable rows={data.quickWins} dim="query" showOpportunity isAr={isAr}/>
                </div>
              )}
              {tab === 'keywords' && (
                <DataTable rows={data.rows} dim="query" isAr={isAr}/>
              )}
              {tab === 'pages' && (
                <DataTable rows={extData?.pages ?? []} dim="page" isAr={isAr}/>
              )}
            </div>
          </div>

          {/* SEO Tips based on data */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                title: isAr ? 'كلمات في المركز 4-10' : 'Keywords in positions 4-10',
                desc: isAr ? 'هذه تحتاج فقط تحسيناً بسيطاً في الـ Title و H1 وإضافة محتوى داخلي للوصل للمراكز 1-3' : 'These need only small changes to the title and H1, plus more on-page content, to reach positions 1-3',
                count: data.quickWins.filter(r => r.position <= 10).length,
                color: 'bg-blue-50 border-blue-200 text-blue-800',
                icon: '🎯',
              },
              {
                title: isAr ? 'كلمات في المركز 11-20' : 'Keywords in positions 11-20',
                desc: isAr ? 'تحتاج مقالات أو صفحات جديدة تستهدف هذه الكلمات بشكل مباشر مع روابط داخلية' : 'These need new articles or pages that target the keywords directly, with internal links',
                count: data.quickWins.filter(r => r.position > 10 && r.position <= 20).length,
                color: 'bg-amber-50 border-amber-200 text-amber-800',
                icon: '🔧',
              },
              {
                title: isAr ? 'CTR أقل من 2%' : 'CTR below 2%',
                desc: isAr ? 'حسّن Meta Description ليكون أكثر إغراءً — جرّب أرقاماً وعروضاً في الوصف' : 'Make the meta description more appealing — try numbers and offers in the text',
                count: data.rows.filter(r => r.ctr < 2 && r.impressions > 100).length,
                color: 'bg-purple-50 border-purple-200 text-purple-800',
                icon: '✍️',
              },
            ].map((tip, i) => (
              <div key={i} className={`border rounded-2xl p-4 ${tip.color}`}>
                <div className="flex items-center gap-2 mb-2 min-w-0">
                  <span className="text-xl shrink-0">{tip.icon}</span>
                  <span className="font-black text-sm min-w-0">{tip.title}</span>
                  <span className="ms-auto shrink-0 text-2xl font-black tabular-nums">{tip.count}</span>
                </div>
                <p className="text-xs leading-relaxed opacity-80">{tip.desc}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-32 gap-2 text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin"/>
          <span className="text-sm">{isAr ? 'جارٍ تحميل بيانات جوجل...' : 'Loading Google data...'}</span>
        </div>
      )}
    </div>
  )
}

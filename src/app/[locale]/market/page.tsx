import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'
import { TrendingUp, TrendingDown, ArrowUpRight } from 'lucide-react'

export const revalidate = 1800

/**
 * Full opportunity board. Shows only rows the pipeline has already published, i.e. the same
 * `opportunities` data as the homepage and /trade. When there is nothing to show it says so:
 * never fall back to sample rows here, visitors read them as real market data.
 */
interface Opp {
  id: string
  title: string
  title_ar: string | null
  category_guess: string | null
  trend_direction: string | null
  composite_score: number | null
  published_url: string | null
  updated_at: string | null
}

async function getBoard(): Promise<{ rows: Opp[]; livePaths: Set<string> }> {
  try {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
    const [opps, products] = await Promise.all([
      sb.from('opportunities')
        .select('id, title, title_ar, category_guess, trend_direction, composite_score, published_url, updated_at')
        .eq('stage', 'published')
        // 'stable' is also what the trend engine stores when Google Trends returned nothing, so those
        // scores may rest on defaults. Rising/falling only comes from measured data.
        .in('trend_direction', ['rising', 'falling'])
        .order('composite_score', { ascending: false })
        .limit(100),
      sb.from('products').select('id, slug').eq('is_published', true),
    ])
    if (opps.error) console.error('[market]', opps.error.message)
    // A product can be unpublished after its opportunity was, and its page then 404s: link only to live pages.
    const livePaths = new Set((products.data ?? []).map(p => `/products/${p.slug ?? p.id}`))
    return { rows: (opps.data ?? []) as Opp[], livePaths }
  } catch {
    return { rows: [], livePaths: new Set() }
  }
}

export default async function MarketPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const isAr = locale === 'ar'
  const { rows, livePaths } = await getBoard()

  const latest = rows.reduce<string | null>((m, r) => (r.updated_at && (!m || r.updated_at > m) ? r.updated_at : m), null)
  const updated = latest
    ? new Date(latest).toLocaleDateString(isAr ? 'ar-AE' : 'en-AE', { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  const trend = (t: string | null) =>
    t === 'rising' ? { icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />, label: isAr ? 'صاعد' : 'Rising' }
    : { icon: <TrendingDown className="w-3.5 h-3.5 text-rose-400" />, label: isAr ? 'هابط' : 'Falling' }

  return (
    <div className="min-h-screen bg-gray-50 px-5 py-12" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-black text-gray-900 mb-3 tracking-tight">
          {isAr ? 'فرص السوق الإماراتي' : 'UAE market opportunities'}
        </h1>
        <p className="text-gray-500 text-sm max-w-2xl leading-relaxed mb-8">
          {isAr
            ? 'منتجات يرصدها نظامنا من اهتمام البحث في Google داخل الإمارات، مرتّبة بدرجة مركّبة من 100. استخدمها كنقطة بداية للبحث، لا كدليل على حجم المبيعات.'
            : 'Products our system picks up from Google search interest in the UAE, ranked by a composite score out of 100. Use them as a starting point for research, not as proof of sales volume.'}
        </p>

        {rows.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl px-6 py-16 text-center">
            <p className="text-gray-700 font-semibold mb-2">{isAr ? 'لا توجد فرص منشورة حالياً' : 'No published opportunities right now'}</p>
            <p className="text-gray-500 text-sm mb-5">
              {isAr ? 'إن كنت تبحث عن منتج محدد، أخبرنا به.' : 'If you are looking for a specific product, tell us about it.'}
            </p>
            <Link href={`/${locale}/source`} className="text-sm font-semibold text-orange-600 hover:underline">
              {isAr ? 'اطلب عروض الموردين' : 'Request supplier offers'}
            </Link>
          </div>
        ) : (
          <ol className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
            {rows.map((o, i) => {
              const t = trend(o.trend_direction)
              const name = (isAr ? o.title_ar : o.title) || o.title
              const href = o.published_url && livePaths.has(o.published_url) ? `/${locale}${o.published_url}` : null
              return (
                <li key={o.id} className="flex items-center gap-3 px-5 py-4">
                  <span className="font-mono text-[11px] text-gray-400 w-6">{String(i + 1).padStart(2, '0')}</span>
                  <div className="flex-1 min-w-0">
                    {href ? (
                      <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-orange-600">
                        <span dir="auto">{name}</span><ArrowUpRight className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                      </Link>
                    ) : (
                      <span dir="auto" className="text-sm font-semibold text-gray-900">{name}</span>
                    )}
                    {o.category_guess && <div className="text-[11px] text-gray-500 mt-0.5">{o.category_guess}</div>}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-gray-600">{t.icon}{t.label}</span>
                  <span className="font-mono text-sm font-bold text-orange-500 tabular-nums w-14 text-end" dir="ltr">
                    {o.composite_score ?? '—'}<span className="text-[10px] font-normal text-gray-400">/100</span>
                  </span>
                </li>
              )
            })}
          </ol>
        )}

        <div className="mt-6 text-xs text-gray-500 leading-relaxed max-w-2xl">
          <p>
            {isAr
              ? 'تجمع الدرجة أربعة مؤشرات: اتجاه البحث، والفجوة، والمراجحة، وقابلية التسجيل. بعض مدخلاتها تقديرات مبنية على فئة المنتج، فتحقّق من السعر والتوفر واشتراطات التسجيل قبل أي التزام.'
              : 'The score combines four indicators: search trend, gap, arbitrage and registrability. Some inputs are estimates based on the product category, so check price, availability and registration requirements before you commit.'}
          </p>
          {updated && <p className="mt-2">{isAr ? `آخر تحديث للقائمة: ${updated}` : `List last updated: ${updated}`}</p>}
        </div>
      </div>
    </div>
  )
}

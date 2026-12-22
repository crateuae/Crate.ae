import Link from 'next/link'
import { Boxes, FolderTree, TrendingUp, AlertTriangle, Mail, FileText, ShoppingCart, PackageOpen, Telescope, Handshake, ArrowUpRight } from 'lucide-react'
import { getDashboardStats, getProducts } from '@/lib/supabase/actions'
import { requireAdmin } from '@/lib/security/admin'
import { attentionCounts, type AttentionCounts } from '@/lib/dashboard/counts'

export const dynamic = 'force-dynamic'

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const isAr = locale === 'ar'

  const empty: AttentionCounts = { mail: null, requests: null, buyer_requests: null, supplier_offers: null, discoveries: null, partner_orders: null }
  const [stats, allProducts, waiting] = await Promise.all([
    getDashboardStats().catch(() => null),
    getProducts().catch(() => []),
    requireAdmin().then(() => attentionCounts()).catch(() => empty),
  ])

  const topOpportunities = allProducts
    .filter((p: Record<string, unknown>) => p.market_signal && p.market_signal !== 'stable')
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) => Number(b.gap_score || 0) - Number(a.gap_score || 0))
    .slice(0, 6)

  const attention = [
    { key: 'mail', href: '/dashboard/mail', icon: Mail, ar: 'بريد غير مقروء', en: 'Unread mail' },
    { key: 'requests', href: '/dashboard/rfq', icon: FileText, ar: 'طلبات جديدة', en: 'New requests' },
    { key: 'buyer_requests', href: '/dashboard/buyer-requests', icon: ShoppingCart, ar: 'طلبات مشترين بانتظارك', en: 'Buyer requests waiting' },
    { key: 'supplier_offers', href: '/dashboard/supplier-offers', icon: PackageOpen, ar: 'عروض موردين للمراجعة', en: 'Supplier offers to review' },
    { key: 'partner_orders', href: '/dashboard/partners', icon: Handshake, ar: 'طلبات ملصقات قيد التنفيذ', en: 'Label orders in progress' },
    { key: 'discoveries', href: '/dashboard/discovery', icon: Telescope, ar: 'فرص مكتشفة للمراجعة', en: 'Discoveries to review' },
  ] as const

  const catalogue = [
    { ar: 'المنتجات النشطة', en: 'Active products', value: stats?.active, icon: Boxes, color: 'text-orange-500', bg: 'bg-orange-50', href: '/dashboard/products' },
    { ar: 'التصنيفات', en: 'Categories', value: stats?.categories, icon: FolderTree, color: 'text-sky-600', bg: 'bg-sky-50', href: '/dashboard/products-categories' },
    { ar: 'منتجات عليها نقص', en: 'Products in shortage', value: stats?.shortage, icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50', href: '/dashboard/products' },
    { ar: 'فرص استيراد (غير مسجّلة)', en: 'Import gaps (unregistered)', value: stats?.unregistered, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50', href: '/dashboard/products' },
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      <div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight">{isAr ? 'نظرة عامة' : 'Overview'}</h1>
        <p className="text-gray-400 text-sm mt-1">{isAr ? 'ما ينتظرك اليوم، ثم أرقام الكتالوج.' : 'What is waiting for you today, then the catalogue figures.'}</p>
      </div>

      {/* Waiting for action */}
      <section>
        <h2 className="text-sm font-bold text-gray-700 mb-3">{isAr ? 'بانتظار إجراء' : 'Waiting for action'}</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {attention.map(a => {
            const n = waiting[a.key]
            const hot = !!n
            return (
              <Link key={a.key} href={`/${locale}${a.href}`}
                className={`min-w-0 rounded-2xl border p-3.5 sm:p-4 transition-all hover:shadow-md hover:-translate-y-0.5 ${hot ? 'bg-white border-orange-200' : 'bg-white border-gray-200'}`}>
                <div className="flex items-center justify-between">
                  <a.icon className={`w-5 h-5 ${hot ? 'text-orange-500' : 'text-gray-300'}`} />
                  <ArrowUpRight className="w-3.5 h-3.5 text-gray-300 rtl:-scale-x-100" />
                </div>
                <div className={`text-2xl sm:text-3xl font-black mt-2 tabular-nums ${hot ? 'text-gray-900' : 'text-gray-300'}`}>{n ?? '—'}</div>
                <div className="text-xs text-gray-500 mt-0.5 leading-snug break-words">{isAr ? a.ar : a.en}</div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Catalogue */}
      <section>
        <h2 className="text-sm font-bold text-gray-700 mb-3">{isAr ? 'الكتالوج' : 'Catalogue'}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {catalogue.map((s, i) => (
            <Link key={i} href={`/${locale}${s.href}`} className="min-w-0 bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 hover:shadow-md hover:-translate-y-0.5 transition-all">
              <div className={`w-10 h-10 ${s.bg} rounded-xl flex items-center justify-center mb-3`}><s.icon className={`w-5 h-5 ${s.color}`} /></div>
              <div className={`text-2xl sm:text-3xl font-black tabular-nums ${s.color}`}>{s.value ?? '—'}</div>
              <div className="text-xs text-gray-400 mt-1 break-words">{isAr ? s.ar : s.en}</div>
            </Link>
          ))}
        </div>
        {!stats && <p className="text-xs text-red-500 mt-2">{isAr ? 'تعذّر تحميل أرقام الكتالوج.' : 'Could not load the catalogue figures.'}</p>}
      </section>

      {/* Top opportunities */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-bold text-gray-700">{isAr ? 'أعلى الفرص حالياً' : 'Top opportunities now'}</h2>
          <Link href={`/${locale}/market`} className="text-xs font-semibold text-orange-500 hover:underline">{isAr ? 'كل الفرص ←' : 'All opportunities →'}</Link>
        </div>
        {topOpportunities.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">{isAr ? 'لا توجد منتجات عليها إشارة سوق بعد.' : 'No products with a market signal yet.'}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
            {topOpportunities.map((p: Record<string, unknown>) => {
              const sig = String(p.market_signal || 'stable')
              const sigColors: Record<string, string> = { shortage: 'text-red-600 bg-red-50', rising: 'text-emerald-600 bg-emerald-50', arbitrage: 'text-amber-600 bg-amber-50', stable: 'text-gray-500 bg-gray-100' }
              const sigLabels: Record<string, string> = { shortage: isAr ? 'نقص' : 'Shortage', rising: isAr ? 'صاعد' : 'Rising', arbitrage: isAr ? 'فرق سعر' : 'Price gap', stable: isAr ? 'مستقر' : 'Stable' }
              return (
                <div key={String(p.id)} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 transition-colors">
                  <span className="text-xl shrink-0">{String(p.image_emoji || '📦')}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-gray-800 truncate">{isAr ? String(p.name_ar ?? p.name_en ?? '') : String(p.name_en ?? p.name_ar ?? '')}</div>
                    <div className="text-xs text-gray-400 truncate">{String(p.brand || '')}</div>
                  </div>
                  <span className="shrink-0 text-xs font-black text-orange-500 tabular-nums">{String(p.gap_score || 0)}</span>
                  <span className={`shrink-0 whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full ${sigColors[sig] || ''}`}>{sigLabels[sig] || sig}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

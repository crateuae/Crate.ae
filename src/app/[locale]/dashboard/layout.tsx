'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  Boxes, FolderTree, Package, ShieldCheck, LayoutDashboard, LogOut, Store, LineChart, Activity, FileText, Megaphone,
  Telescope, Network, Handshake, PackageOpen, ShoppingCart, Mail, Inbox, Users, Library, Sparkles, ChevronDown, Menu, X,
  type LucideIcon,
} from 'lucide-react'
import type { AttentionCounts } from '@/lib/dashboard/counts'

type CountKey = keyof AttentionCounts
interface Item { href: string; icon: LucideIcon; ar: string; en: string; count?: CountKey }
interface Group { key: string; icon: LucideIcon; ar: string; en: string; items: Item[] }

/** One home per job: each page sits in exactly one section; the section is the workflow it belongs to. */
const GROUPS: Group[] = [
  {
    key: 'inbox', icon: Inbox, ar: 'الوارد والطلبات', en: 'Inbox & requests', items: [
      { href: '/dashboard/mail', icon: Mail, ar: 'البريد', en: 'Mail', count: 'mail' },
      { href: '/dashboard/rfq', icon: FileText, ar: 'صندوق الطلبات', en: 'Requests inbox', count: 'requests' },
      { href: '/dashboard/buyer-requests', icon: ShoppingCart, ar: 'طلبات المشترين', en: 'Buyer requests', count: 'buyer_requests' },
      { href: '/dashboard/supplier-offers', icon: PackageOpen, ar: 'عروض الموردين', en: 'Supplier offers', count: 'supplier_offers' },
    ],
  },
  {
    key: 'network', icon: Users, ar: 'العملاء والموردون', en: 'Contacts & suppliers', items: [
      { href: '/dashboard/crm', icon: Network, ar: 'CRM وجهات الاتصال', en: 'CRM & contacts' },
      { href: '/dashboard/providers', icon: Store, ar: 'دليل الموردين', en: 'Supplier directory' },
      { href: '/dashboard/partners', icon: Handshake, ar: 'الشركاء والتنفيذ', en: 'Partners & fulfilment', count: 'partner_orders' },
    ],
  },
  {
    key: 'marketing', icon: Megaphone, ar: 'التسويق', en: 'Marketing', items: [
      { href: '/dashboard/campaigns', icon: Megaphone, ar: 'الحملات', en: 'Campaigns' },
      { href: '/dashboard/seo', icon: LineChart, ar: 'SEO — جوجل', en: 'SEO — Google' },
    ],
  },
  {
    key: 'catalogue', icon: Library, ar: 'الكتالوج', en: 'Catalogue', items: [
      { href: '/dashboard/products', icon: Boxes, ar: 'المنتجات', en: 'Products' },
      { href: '/dashboard/products-categories', icon: FolderTree, ar: 'التصنيفات', en: 'Categories' },
      { href: '/dashboard/packaging', icon: Package, ar: 'مواصفات التعبئة', en: 'Packaging specs' },
      { href: '/dashboard/compliance-rules', icon: ShieldCheck, ar: 'اشتراطات التسجيل', en: 'Compliance rules' },
    ],
  },
  {
    key: 'market', icon: Sparkles, ar: 'فرص السوق', en: 'Opportunities', items: [
      { href: '/dashboard/discovery', icon: Telescope, ar: 'اكتشاف الفرص', en: 'Discovery', count: 'discoveries' },
      { href: '/dashboard/organism', icon: Activity, ar: 'المحرك الآلي', en: 'Automation engine' },
    ],
  },
]

const OPEN_KEY = 'crate_nav_open'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const locale = pathname.split('/')[1] || 'ar'
  const isAr = locale === 'ar'
  // Only the admin reaches the dashboard: from now on this browser is not counted as a visitor.
  useEffect(() => { try { localStorage.setItem('crate_owner', '1') } catch { /* storage blocked */ } }, [])

  const isActive = (href: string) => pathname === `/${locale}${href}` || pathname.startsWith(`/${locale}${href}/`)
  const activeGroup = GROUPS.find(g => g.items.some(i => isActive(i.href)))?.key

  // Open sections: remembered per browser; the section of the current page always opens.
  const [open, setOpen] = useState<Record<string, boolean>>({ inbox: true })
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(OPEN_KEY) || 'null'); if (saved && typeof saved === 'object') setOpen(saved) } catch { /* ignore */ }
  }, [])
  useEffect(() => { if (activeGroup) setOpen(o => (o[activeGroup] ? o : { ...o, [activeGroup]: true })) }, [activeGroup])
  const toggle = (k: string) => setOpen(o => {
    const next = { ...o, [k]: !o[k] }
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)) } catch { /* ignore */ }
    return next
  })

  // Badges: what is waiting — refreshed on navigation and every 2 minutes.
  const [counts, setCounts] = useState<Partial<AttentionCounts>>({})
  useEffect(() => {
    let live = true
    const load = () => fetch('/api/admin/nav-counts', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null)).then(j => { if (live && j) setCounts(j) }).catch(() => {})
    load()
    const t = setInterval(load, 120_000)
    return () => { live = false; clearInterval(t) }
  }, [pathname])

  const badge = (n: number | null | undefined, strong = true) => (n ? (
    <span className={`ms-auto min-w-5 h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center ${strong ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-700'}`}>{n > 99 ? '99+' : n}</span>
  ) : null)

  const overviewActive = pathname === `/${locale}/dashboard`
  const [drawer, setDrawer] = useState(false)
  useEffect(() => { setDrawer(false) }, [pathname])
  const totalWaiting = (['mail', 'requests', 'buyer_requests', 'supplier_offers'] as CountKey[]).reduce((s, k) => s + Number(counts[k] ?? 0), 0)
  const currentTitle = overviewActive ? (isAr ? 'نظرة عامة' : 'Overview')
    : (() => { const it = GROUPS.flatMap(g => g.items).find(i => isActive(i.href)); return it ? (isAr ? it.ar : it.en) : (isAr ? 'لوحة الإدارة' : 'Admin panel') })()

  return (
    <div className="min-h-screen bg-gray-50 flex" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Phones/tablets: a bar with the current page + a button that opens the menu as a drawer */}
      <div className="lg:hidden fixed top-[58px] inset-x-0 z-30 h-12 bg-white/95 backdrop-blur border-b border-gray-200 flex items-center gap-2 px-3">
        <button type="button" onClick={() => setDrawer(true)} aria-label={isAr ? 'القائمة' : 'Menu'}
          className="relative w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-700 hover:bg-gray-50">
          <Menu className="w-4 h-4" />
          {totalWaiting > 0 && <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-white" />}
        </button>
        <span className="text-sm font-semibold text-gray-800 truncate">{currentTitle}</span>
      </div>
      {drawer && <div className="lg:hidden fixed inset-0 top-[58px] z-40 bg-black/30" onClick={() => setDrawer(false)} />}

      {/* Sidebar: fixed on large screens, a drawer below that */}
      <aside className={`w-64 lg:w-60 bg-white border-e border-gray-200 flex flex-col fixed top-[58px] bottom-0 z-50 lg:z-40 start-0 transition-transform duration-200 lg:translate-x-0 ${drawer ? 'translate-x-0 shadow-xl' : (isAr ? 'translate-x-full' : '-translate-x-full')}`}>
        <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">{isAr ? 'لوحة الإدارة' : 'Admin panel'}</div>
          <button type="button" onClick={() => setDrawer(false)} className="lg:hidden p-1 rounded-lg text-gray-400 hover:bg-gray-50" aria-label={isAr ? 'إغلاق' : 'Close'}><X className="w-4 h-4" /></button>
        </div>
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          <Link href={`/${locale}/dashboard`}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all ${overviewActive ? 'bg-orange-50 text-orange-600 font-semibold' : 'text-gray-700 hover:bg-gray-50'}`}>
            <LayoutDashboard className="w-4 h-4 flex-shrink-0" />{isAr ? 'نظرة عامة' : 'Overview'}
          </Link>

          {GROUPS.map(g => {
            const isOpen = !!open[g.key]
            const waiting = g.items.reduce((s, i) => s + (i.count ? Number(counts[i.count] ?? 0) : 0), 0)
            return (
              <div key={g.key} className="pt-1">
                <button type="button" onClick={() => toggle(g.key)} aria-expanded={isOpen}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-colors ${activeGroup === g.key ? 'text-orange-600 font-semibold' : 'text-gray-700 hover:bg-gray-50'}`}>
                  <g.icon className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate">{isAr ? g.ar : g.en}</span>
                  {!isOpen && badge(waiting, false)}
                  <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''} ${!isOpen && waiting ? '' : 'ms-auto'}`} />
                </button>
                {isOpen && (
                  <div className="mt-0.5 ms-4 ps-2 border-s border-gray-100 space-y-0.5">
                    {g.items.map(item => {
                      const active = isActive(item.href)
                      return (
                        <Link key={item.href} href={`/${locale}${item.href}`}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-all ${active ? 'bg-orange-50 text-orange-600 font-semibold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}>
                          <item.icon className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{isAr ? item.ar : item.en}</span>
                          {item.count && badge(counts[item.count])}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <div className="px-3 py-3 border-t border-gray-100">
          <Link href={`/${locale}`}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors">
            <LogOut className="w-4 h-4" />
            {isAr ? 'الخروج من اللوحة' : 'Exit dashboard'}
          </Link>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 min-h-[calc(100vh-58px)] pt-12 lg:pt-0 lg:ms-60">
        {children}
      </main>
    </div>
  )
}

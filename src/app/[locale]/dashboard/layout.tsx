'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Boxes, FolderTree, Package, ShieldCheck, LayoutDashboard, ArrowRight, LogOut, Store, LineChart, Activity, FileText, Megaphone, Telescope, UserCheck, Network, Handshake, PackageOpen, ShoppingCart, Mail } from 'lucide-react'

const SIDEBAR_ITEMS = [
  { href: '/dashboard', icon: LayoutDashboard, label_ar: 'نظرة عامة', label_en: 'Overview', exact: true },
  { href: '/dashboard/mail', icon: Mail, label_ar: 'البريد', label_en: 'Mail' },
  { href: '/dashboard/crm', icon: Network, label_ar: 'CRM الموحّد', label_en: 'Unified CRM' },
  { href: '/dashboard/organism', icon: Activity, label_ar: 'حالة الكائن', label_en: 'Organism' },
  { href: '/dashboard/rfq', icon: FileText, label_ar: 'صندوق الطلبات', label_en: 'Requests Inbox' },
  { href: '/dashboard/supplier-offers', icon: PackageOpen, label_ar: 'عروض الموردين', label_en: 'Supplier Offers' },
  { href: '/dashboard/buyer-requests', icon: ShoppingCart, label_ar: 'طلبات المشترين', label_en: 'Buyer Requests' },
  { href: '/dashboard/campaigns', icon: Megaphone, label_ar: 'الحملات', label_en: 'Campaigns' },
  { href: '/dashboard/contacts', icon: UserCheck, label_ar: 'جهات الاتصال', label_en: 'Contacts' },
  { href: '/dashboard/providers', icon: Store, label_ar: 'الموردون', label_en: 'Providers' },
  { href: '/dashboard/partners', icon: Handshake, label_ar: 'الشركاء والتنفيذ', label_en: 'Partners & Fulfillment' },
  { href: '/dashboard/products', icon: Boxes, label_ar: 'المنتجات', label_en: 'Products' },
  { href: '/dashboard/products-categories', icon: FolderTree, label_ar: 'تصنيفات المنتجات', label_en: 'Product Categories' },
  { href: '/dashboard/discovery', icon: Telescope, label_ar: 'اكتشاف الفرص', label_en: 'Discovery' },
  { href: '/dashboard/seo', icon: LineChart, label_ar: 'SEO — جوجل', label_en: 'SEO — Google' },
  { href: '/dashboard/packaging', icon: Package, label_ar: 'مواصفات التعبئة', label_en: 'Packaging Specs' },
  { href: '/dashboard/compliance-rules', icon: ShieldCheck, label_ar: 'اشتراطات التسجيل', label_en: 'Compliance Rules' },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const locale = pathname.split('/')[1] || 'ar'
  const isAr = locale === 'ar'
  // Only the admin reaches the dashboard: from now on this browser is not counted as a visitor.
  useEffect(() => { try { localStorage.setItem('crate_owner', '1') } catch { /* storage blocked */ } }, [])
  // Unread mail badge — refreshed on navigation and every 2 minutes while the dashboard is open.
  const [unread, setUnread] = useState<number | null>(null)
  useEffect(() => {
    let live = true
    const load = () => fetch('/api/admin/mail?summary=1', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null)).then(j => { if (live && j) setUnread(typeof j.unread === 'number' ? j.unread : null) }).catch(() => {})
    load()
    const t = setInterval(load, 120_000)
    return () => { live = false; clearInterval(t) }
  }, [pathname])

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-60 bg-white border-e border-gray-200 flex flex-col fixed top-[58px] bottom-0 z-40 start-0">
        <div className="px-4 py-5 border-b border-gray-100">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
            {isAr ? 'لوحة الإدارة' : 'Admin Panel'}
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {SIDEBAR_ITEMS.map(item => {
            const path = `/${locale}${item.href}`
            const active = item.exact ? pathname === path : pathname.startsWith(path)
            return (
              <Link key={item.href} href={path}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all ${
                  active
                    ? 'bg-orange-50 text-orange-600 font-semibold'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}>
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {isAr ? item.label_ar : item.label_en}
                {item.href === '/dashboard/mail' && !!unread && (
                  <span className="ms-auto min-w-5 h-5 px-1.5 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center">{unread > 99 ? '99+' : unread}</span>
                )}
                {active && !(item.href === '/dashboard/mail' && unread) && <ArrowRight className={`w-3.5 h-3.5 ms-auto ${isAr ? 'rotate-180' : ''}`} />}
              </Link>
            )
          })}
        </nav>
        <div className="px-3 py-4 border-t border-gray-100">
          <Link href={`/${locale}`}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-900 transition-colors">
            <LogOut className="w-4 h-4" />
            {isAr ? 'الخروج من اللوحة' : 'Exit Dashboard'}
          </Link>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-h-screen overflow-hidden" style={{ marginInlineStart: '240px' }}>
        {children}
      </main>
    </div>
  )
}

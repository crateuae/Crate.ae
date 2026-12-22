'use client'
/**
 * Unified CRM — one page for the people Crate deals with.
 *   Overview : totals, sources, statuses, recent contacts, most active suppliers, mail summary.
 *   Contacts : import, approve pending claims, browse/search/export every contact.
 * (Contacts used to be a separate page; /dashboard/contacts now redirects to ?tab=contacts.)
 */
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Activity, LayoutGrid, UserCheck } from 'lucide-react'
import CrmOverview from '@/components/crm/CrmOverview'
import ContactsManager from '@/components/crm/ContactsManager'

type Tab = 'overview' | 'contacts'

export default function CrmPage() {
  const isAr = !usePathname()?.startsWith('/en')
  const [tab, setTab] = useState<Tab>('overview')

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'contacts') setTab('contacts')
  }, [])
  const pick = (t: Tab) => {
    setTab(t)
    const u = new URL(window.location.href)
    if (t === 'overview') u.searchParams.delete('tab'); else u.searchParams.set('tab', t)
    window.history.replaceState(null, '', u.toString())
  }

  const TABS: { key: Tab; icon: typeof Activity; ar: string; en: string }[] = [
    { key: 'overview', icon: LayoutGrid, ar: 'نظرة عامة', en: 'Overview' },
    { key: 'contacts', icon: UserCheck, ar: 'جهات الاتصال', en: 'Contacts' },
  ]

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 min-w-0" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2"><Activity className="w-6 h-6 text-orange-500 shrink-0" />{isAr ? 'CRM الموحّد' : 'Unified CRM'}</h1>
        <p className="text-sm text-slate-400 mt-1 break-words">
          {isAr ? 'كل جهات الاتصال في مكان واحد — المصادر والموافقات والموردون، والاستيراد والمراجعة.' : 'Every contact in one place — sources, consent and suppliers, plus import and review.'}
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
        {TABS.map(t => (
          <button key={t.key} type="button" onClick={() => pick(t.key)}
            className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap px-3 sm:px-4 py-2.5 text-sm -mb-px border-b-2 transition-colors ${tab === t.key ? 'border-orange-500 text-orange-600 font-semibold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            <t.icon className="w-4 h-4" />{isAr ? t.ar : t.en}
          </button>
        ))}
      </div>

      {tab === 'overview' ? <CrmOverview /> : <ContactsManager />}
    </div>
  )
}

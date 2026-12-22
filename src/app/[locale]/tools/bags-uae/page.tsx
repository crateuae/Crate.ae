import type { Metadata } from 'next'
import BagsClient from './BagsClient'
import { pageAlternates } from '@/lib/seo/alternates'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const isAr = locale === 'ar'
  return {
    title: isAr ? 'هل يمكن استيراد هذا الكيس؟ كاشف الأكياس في الإمارات — Crate' : 'Can you import this bag? UAE bags check — Crate',
    description: isAr ? 'اختر نوع الكيس ومادته وسماكته لتعرف موقفه من قيود الأكياس في الإمارات.' : 'Pick the bag type, material and thickness to see where it stands under the UAE bag restrictions.',
    alternates: pageAlternates(locale, '/tools/bags-uae'),
  }
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return <BagsClient locale={locale === 'en' ? 'en' : 'ar'} />
}

import type { Metadata } from 'next'
import PlasticBanClient from './PlasticBanClient'
import { pageAlternates } from '@/lib/seo/alternates'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const isAr = locale === 'ar'
  return {
    title: isAr ? 'هل يمكن استيراد هذا المنتج؟ كاشف حظر البلاستيك أحادي الاستخدام في الإمارات — Crate' : 'Can you import it? UAE single-use plastics check — Crate',
    description: isAr ? 'اختر المنتج والمادة لتعرف هل هو مقيَّد بقيود البلاستيك أحادي الاستخدام في الإمارات منذ 2026.' : 'Pick the item and material to see whether it falls under the UAE single-use plastics restrictions in force since 2026.',
    alternates: pageAlternates(locale, '/tools/plastic-ban-uae'),
  }
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return <PlasticBanClient locale={locale === 'en' ? 'en' : 'ar'} />
}

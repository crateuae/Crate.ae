import type { Metadata } from 'next'
import ShelfLifeClient from './ShelfLifeClient'
import { pageAlternates } from '@/lib/seo/alternates'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const isAr = locale === 'ar'
  return {
    title: isAr ? 'حاسبة العمر المتبقي للمنتج عند الوصول إلى الإمارات — Crate' : 'Remaining shelf-life calculator for UAE arrival — Crate',
    description: isAr
      ? 'أدخل تاريخ الإنتاج والانتهاء وموعد الوصول لتعرف هل يكفي العمر المتبقي، وآخر تاريخ وصول مناسب.'
      : 'Enter production, expiry and arrival dates to see whether enough shelf life remains, and the latest arrival date that still works.',
    alternates: pageAlternates(locale, '/tools/shelf-life-uae'),
  }
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return <ShelfLifeClient locale={locale === 'en' ? 'en' : 'ar'} />
}

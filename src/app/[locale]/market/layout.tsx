import type { Metadata } from 'next'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  const isAr = locale === 'ar'
  const title = isAr ? 'فرص السوق الإماراتي — منتجات للاستيراد والتوريد' : 'UAE Market Opportunities — Products to Import & Supply'
  const description = isAr
    ? 'اكتشف فرص استيراد وتوريد المواد الغذائية والسلع الاستهلاكية في الإمارات — مرتّبة بدرجة مركّبة مبنية على اهتمام البحث في Google.'
    : 'Discover food & FMCG import and supply opportunities in the UAE — ranked by a composite score based on Google search interest.'
  return {
    title, description,
    alternates: { canonical: `https://www.crate.ae/${locale}/market`, languages: { ar: '/ar/market', en: '/en/market', 'x-default': '/ar/market' } },
    openGraph: { title, description, url: `https://www.crate.ae/${locale}/market` },
  }
}

export default function MarketLayout({ children }: { children: React.ReactNode }) {
  return children
}

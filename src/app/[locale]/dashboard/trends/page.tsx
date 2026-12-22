import { redirect } from 'next/navigation'

// Merged (2026-12-22): its product_trends table never existed, so it was always empty. Kept as a redirect so old links still work.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/dashboard/discovery`)
}
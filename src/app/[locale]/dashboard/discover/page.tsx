import { redirect } from 'next/navigation'

// Merged (2026-12-22): an older copy of Discovery. Kept as a redirect so old links still work.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/dashboard/discovery`)
}
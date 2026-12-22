import { redirect } from 'next/navigation'

// Merged (2026-12-22): gap_alerts is empty and its refresh used a fake cron secret (always 401). Kept as a redirect so old links still work.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/dashboard/discovery`)
}
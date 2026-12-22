import { redirect } from 'next/navigation'

// Merged (2026-12-22): Contacts is now a tab of the Unified CRM page. Kept as a redirect so old links still work.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(`/${locale}/dashboard/crm?tab=contacts`)
}

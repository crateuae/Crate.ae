'use client'
import { usePathname } from 'next/navigation'

/** Renders its children everywhere except inside the admin dashboard (/{locale}/dashboard/...). */
export default function HideInDashboard({ children }: { children: React.ReactNode }) {
  const p = usePathname() || ''
  if (/^\/[a-z]{2}\/dashboard(\/|$)/.test(p)) return null
  return <>{children}</>
}

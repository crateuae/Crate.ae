/**
 * GET /api/admin/nav-counts — badge numbers for the dashboard sidebar (admin-only via src/proxy.ts).
 */
import { NextResponse } from 'next/server'
import { attentionCounts } from '@/lib/dashboard/counts'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json(await attentionCounts())
}

/**
 * /api/admin/compliance-rules — the label rules the compliance checker applies (lib/compliance/engine).
 * Admin-only (src/proxy.ts). The dashboard edits the same table the checker reads.
 *
 * GET                                  → { rules, classes, auto_fields }
 * POST  { product_class, standard_ref, clause, requirement_ar, requirement_en, field_to_check, is_mandatory }
 * PATCH { id, ...any of the above }
 * DELETE ?id=
 */
import { NextRequest, NextResponse } from 'next/server'
import { adminClient } from '@/lib/supabase/admin'
import { AUTO_CHECKED_FIELDS, PRODUCT_CLASSES } from '@/lib/compliance/engine'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const FIELDS = ['product_class', 'standard_ref', 'clause', 'requirement_ar', 'requirement_en', 'field_to_check', 'is_mandatory'] as const
const uuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v)

function clean(b: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const k of FIELDS) {
    if (!(k in b)) continue
    if (k === 'is_mandatory') out[k] = b[k] === true
    else out[k] = String(b[k] ?? '').trim().slice(0, k.startsWith('requirement') ? 600 : 80)
  }
  if (typeof out.field_to_check === 'string') out.field_to_check = out.field_to_check.toLowerCase().replace(/[^a-z0-9_]/g, '_')
  return out
}

export async function GET() {
  const { data, error } = await adminClient().from('compliance_rules').select('*').order('product_class').order('clause')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ rules: data ?? [], classes: PRODUCT_CLASSES, auto_fields: AUTO_CHECKED_FIELDS })
}

export async function POST(req: NextRequest) {
  const row = clean(await req.json().catch(() => ({})))
  for (const k of ['product_class', 'standard_ref', 'requirement_ar', 'requirement_en', 'field_to_check'] as const) {
    if (!row[k]) return NextResponse.json({ error: `${k} required` }, { status: 400 })
  }
  if (!row.clause) row.clause = '-'
  if (!('is_mandatory' in row)) row.is_mandatory = true
  const { data, error } = await adminClient().from('compliance_rules').insert(row).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ rule: data })
}

export async function PATCH(req: NextRequest) {
  const b = await req.json().catch(() => ({})) as Record<string, unknown>
  if (!uuid(b.id)) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const row = clean(b)
  if (!Object.keys(row).length) return NextResponse.json({ error: 'nothing to change' }, { status: 400 })
  const { data, error } = await adminClient().from('compliance_rules').update(row).eq('id', b.id as string).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ rule: data })
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!uuid(id)) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const { error } = await adminClient().from('compliance_rules').delete().eq('id', id!)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

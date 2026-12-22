'use server'
import { requireAdmin } from '@/lib/security/admin'
import { adminClient } from '@/lib/supabase/admin'

// Every export of a 'use server' file is a publicly callable endpoint, and this client uses the
// service-role key. So: nothing here is exported except admin-only actions, and each one checks
// the confirmed admin session before touching the database. Public reads live elsewhere
// (src/lib/supabase/signals.ts).
//
// The client must NOT carry the session cookie: with it, the request runs as the `authenticated`
// role and row-level security (is_admin(), revoked from authenticated) blocks every read — which
// made the overview show 0 products. adminClient() is a plain service-role client.
async function db() {
  await requireAdmin()
  return adminClient()
}

// ─── Products ────────────────────────────────────────────────

export async function getProducts() {
  const supabase = await db()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function upsertProduct(product: Record<string, unknown>) {
  const supabase = await db()
  const { data, error } = await supabase
    .from('products')
    .upsert(product, { onConflict: 'id' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function toggleProductActive(id: string, is_active: boolean) {
  const supabase = await db()
  const { error } = await supabase
    .from('products')
    .update({ is_active })
    .eq('id', id)
  if (error) throw error
}

export async function deleteProduct(id: string) {
  const supabase = await db()
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw error
}

// ─── Categories ──────────────────────────────────────────────

export async function getCategories() {
  const supabase = await db()
  const { data, error } = await supabase
    .from('product_categories')
    .select('*, product_subcategories(*)')
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function upsertCategory(cat: Record<string, unknown>) {
  const supabase = await db()
  const { data, error } = await supabase
    .from('product_categories')
    .upsert(cat, { onConflict: 'id' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function toggleCategoryActive(id: string, is_active: boolean) {
  const supabase = await db()
  const { error } = await supabase
    .from('product_categories')
    .update({ is_active })
    .eq('id', id)
  if (error) throw error
}

export async function upsertSubcategory(sub: Record<string, unknown>) {
  const supabase = await db()
  const { data, error } = await supabase
    .from('product_subcategories')
    .upsert(sub, { onConflict: 'id' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteSubcategory(id: string) {
  const supabase = await db()
  const { error } = await supabase.from('product_subcategories').delete().eq('id', id)
  if (error) throw error
}

// ─── Market Signals (gap_alerts) ─────────────────────────────

export async function getAllSignals() {
  const supabase = await db()
  const { data, error } = await supabase
    .from('gap_alerts')
    .select('*, products(name_ar, name_en, image_emoji)')
    .order('gap_score', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function upsertSignal(signal: Record<string, unknown>) {
  const supabase = await db()
  const { data, error } = await supabase
    .from('gap_alerts')
    .upsert(signal, { onConflict: 'id' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteSignal(id: string) {
  const supabase = await db()
  const { error } = await supabase.from('gap_alerts').delete().eq('id', id)
  if (error) throw error
}

// ─── Dashboard Stats ─────────────────────────────────────────

export async function getDashboardStats() {
  const supabase = await db()
  const [products, categories] = await Promise.all([
    supabase.from('products').select('id, market_signal, registration_status, is_active'),
    supabase.from('product_categories').select('id'),
  ])
  const p = products.data ?? []
  return {
    total: p.length,
    active: p.filter(x => x.is_active).length,
    categories: categories.data?.length ?? 0,
    shortage: p.filter(x => x.market_signal === 'shortage').length,
    rising: p.filter(x => x.market_signal === 'rising').length,
    unregistered: p.filter(x => x.registration_status === 'unregistered').length,
  }
}

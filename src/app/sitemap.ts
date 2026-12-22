import { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { GUIDE_PRODUCTS, REVIEWED } from '@/lib/import-guides/products'
import { KINDS } from '@/lib/packaging/directory'

const BASE = 'https://www.crate.ae'
const TOOLS_LASTMOD = new Date(REVIEWED)

// Stable lastmod for static pages — bump when a static page's content meaningfully changes.
// (Using new Date() here would change every revalidate and train Google to distrust the sitemap.)
const STATIC_LASTMOD = new Date('2026-07-03')

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export const revalidate = 3600

type Entry = MetadataRoute.Sitemap[number]

function pair(path: string, lastModified: Date, priority: number, changeFrequency: Entry['changeFrequency']): Entry[] {
  return (['ar', 'en'] as const).map(loc => ({
    url: `${BASE}/${loc}${path}`, lastModified, priority, changeFrequency,
  }))
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPairs: Entry[] = [
    ...pair('', STATIC_LASTMOD, 1.0, 'daily'),
    ...pair('/products', STATIC_LASTMOD, 0.9, 'daily'),
    ...pair('/market', STATIC_LASTMOD, 0.8, 'daily'),
    ...pair('/insights', STATIC_LASTMOD, 0.8, 'daily'),
    ...pair('/providers', STATIC_LASTMOD, 0.8, 'weekly'),
    ...pair('/compliance', STATIC_LASTMOD, 0.7, 'monthly'),
    // Section hubs (Import · Trade · Packaging) + the packaging section pages
    ...pair('/trade', TOOLS_LASTMOD, 0.9, 'weekly'),
    ...pair('/packaging', TOOLS_LASTMOD, 0.9, 'weekly'),
    ...pair('/packaging/planner', TOOLS_LASTMOD, 0.8, 'monthly'),
    ...pair('/packaging/suppliers', TOOLS_LASTMOD, 0.8, 'weekly'),
    ...KINDS.flatMap(k => pair(`/packaging/suppliers?kind=${k.key}`, TOOLS_LASTMOD, 0.6, 'weekly')),
    ...pair('/guides/carton-specs', STATIC_LASTMOD, 0.6, 'monthly'),
    // Free tools + generated import guides (reviewed 2026-09-24)
    ...pair('/arabic-food-label-gso-9', new Date('2026-09-27'), 0.9, 'monthly'),
    ...pair('/labels', new Date('2026-09-28'), 0.9, 'weekly'),
    ...pair('/sell-to-uae', new Date('2026-10-27'), 0.7, 'monthly'),
    ...pair('/source', new Date('2026-11-17'), 0.8, 'weekly'),
    ...pair('/source/pistachios', new Date('2026-11-17'), 0.8, 'weekly'),
    ...pair('/source/dates', new Date('2026-11-17'), 0.8, 'weekly'),
    ...pair('/tools/product-registration-uae', TOOLS_LASTMOD, 0.9, 'monthly'),
    ...pair('/tools/certificates-uae', TOOLS_LASTMOD, 0.9, 'monthly'),
    ...pair('/tools/landed-cost-uae', TOOLS_LASTMOD, 0.9, 'monthly'),
    ...pair('/tools/shelf-life-uae', TOOLS_LASTMOD, 0.7, 'monthly'),
    ...pair('/tools/plastic-ban-uae', TOOLS_LASTMOD, 0.7, 'monthly'),
    ...pair('/tools/bags-uae', TOOLS_LASTMOD, 0.7, 'monthly'),
    ...pair('/tools/nutrition', TOOLS_LASTMOD, 0.6, 'monthly'),
    ...pair('/search', TOOLS_LASTMOD, 0.5, 'weekly'),
    ...pair('/about', TOOLS_LASTMOD, 0.7, 'monthly'),
    ...pair('/privacy', TOOLS_LASTMOD, 0.3, 'yearly'),
    ...pair('/terms', TOOLS_LASTMOD, 0.3, 'yearly'),
    ...pair('/import', TOOLS_LASTMOD, 0.9, 'monthly'),
    ...GUIDE_PRODUCTS.flatMap(p => pair(`/import/${p.slug}`, TOOLS_LASTMOD, 0.8, 'monthly')),
  ]

  // Product pages — use the keyword slug (falls back to id only if slug missing).
  const { data: products } = await supabase
    .from('products')
    .select('id, slug, updated_at')
    .eq('is_active', true)
    .eq('is_published', true) // the product page 404s unless published — never submit a URL that 404s

  const productUrls = (products ?? []).flatMap(p =>
    pair(`/products/${p.slug ?? p.id}`, p.updated_at ? new Date(p.updated_at) : STATIC_LASTMOD, 0.8, 'weekly')
  )

  // Provider pages — only those with a slug (indexable company pages).
  const { data: providers } = await supabase
    .from('providers')
    .select('slug, updated_at')
    .eq('is_active', true)
    .not('slug', 'is', null)

  const providerUrls = (providers ?? []).flatMap(p =>
    pair(`/providers/${p.slug}`, p.updated_at ? new Date(p.updated_at) : STATIC_LASTMOD, 0.6, 'monthly')
  )

  // Insight articles (organism-published SEO content).
  const { data: articles } = await supabase
    .from('articles')
    .select('slug, published_at')
    .eq('is_published', true)

  const articleUrls = (articles ?? []).flatMap(a =>
    pair(`/insights/${a.slug}`, a.published_at ? new Date(a.published_at) : STATIC_LASTMOD, 0.7, 'weekly')
  )

  return [...staticPairs, ...productUrls, ...providerUrls, ...articleUrls]
}

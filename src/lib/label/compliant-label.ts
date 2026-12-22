// ═══════════════════════════════════════════════════════════════════════════
// Compliant-label ARTWORK generator — deterministic, zero AI/credit.
//
// Turns the data a compliance check already produced (product name, ingredients,
// allergens, dates, nutrition, net content, origin, additive flags) into a print-ready
// SVG label laid out with the UAE.S 9 mandatory sections (Arabic + English).
// Missing mandatory fields render as visible red placeholders so the importer
// knows exactly what to supply before printing. Output is a self-contained SVG
// string (scalable, print-ready; the UI can also rasterize it to PNG).
//
// Bidi rule that cost a whole afternoon: for an SVG <text> with direction="rtl" the
// "start" of the string is its RIGHT end. Right-aligned Arabic is therefore
// text-anchor="start" at the right margin — with "end" the text runs OFF the right edge.
//
// And its twin, which cost the second afternoon: `direction` is INHERITED from the page. On
// the Arabic site (html dir="rtl") every English line without its own direction turned
// right-to-left — "start" became the right end, the English ran off the left edge and
// "20 g" printed as "g 20". So every <text> here states its direction, and the root pins
// ltr, so the label draws the same inside an Arabic page as it does in a downloaded file.
// ═══════════════════════════════════════════════════════════════════════════

export interface LabelData {
  product_name?: string
  product_name_ar?: string | null
  product_class?: string
  net_content?: string | null
  country_of_origin?: string | null
  origin_ar?: string | null
  has_sulfites?: boolean
  ingredients?: string          // free text (EN or AR)
  ingredients_ar?: string | null
  allergens?: string | null     // e.g. "Contains: milk, egg. May contain traces of nuts."
  allergens_ar?: string | null  // e.g. "يحتوي على: حليب، بيض. قد يحتوي على آثار المكسرات."
  storage?: string | null
  production_date?: string | null
  expiry_date?: string | null
  importer?: string | null
  nutrition?: { columns: string[]; rows: { label: string; values: string[] }[] }
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const AR_RE = /[؀-ۿ]/
const hasAr = (s: unknown) => AR_RE.test(String(s ?? ''))
/** value class: Arabic-bearing values get the Arabic face and a slightly larger size */
const vcls = (s: unknown) => (hasAr(s) ? 'v ar' : 'v')

// Right-aligned Arabic run (see the bidi rule above).
const rtlAttrs = 'text-anchor="start" direction="rtl"'

// Naive word-wrap → tspans. `rtl` right-anchors each line at x (Arabic reads from x leftward).
function wrap(text: string, maxChars: number, x: number, y: number, lh: number, opts: { rtl?: boolean; cls?: string } = {}): { svg: string; lines: number } {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) { lines.push(cur); cur = w }
    else cur = (cur ? cur + ' ' : '') + w
  }
  if (cur) lines.push(cur)
  if (!lines.length) lines.push('')
  const attrs = opts.rtl ? rtlAttrs : 'text-anchor="start" direction="ltr"'
  const svg = `<text x="${x}" y="${y}" ${attrs} class="${opts.cls || 'v'}">` +
    lines.map((ln, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lh}">${esc(ln)}</tspan>`).join('') +
    `</text>`
  return { svg, lines: lines.length }
}

/**
 * @param opts.fluid  for an on-screen preview: the SVG scales to its container (width 100%).
 *                    Leave it off for a download — the PNG rasteriser needs the fixed size.
 */
export function buildLabelSVG(d: LabelData, opts: { fluid?: boolean } = {}): string {
  const W = 620, PAD = 28, R = W - PAD
  const parts: string[] = []
  let y = 56

  const missing = (label_ar: string) => `<tspan class="missing">— ${esc(label_ar)} —</tspan>`
  const val = (v: unknown, label_ar: string) => (v && String(v).trim()) ? esc(v) : missing(label_ar)
  // A right-aligned value row: grey bilingual label on the left, value on the right.
  // A long value (importer name + address, a bilingual storage line) drops under the label
  // and wraps, so it never runs into the label text.
  const row = (label: string, v: unknown, label_ar: string) => {
    parts.push(`<text direction="ltr" x="${PAD}" y="${y}" class="lbl">${esc(label)}</text>`)
    const s = v && String(v).trim() ? String(v).trim() : ''
    if (s.length > 58) {
      // A bilingual value is split at " · " into one line per language, each right-aligned in
      // its own direction — word-wrapping a mixed string inside one rtl paragraph scrambles the
      // Latin run across lines.
      y += 22
      for (const seg of s.split(' · ').map(x => x.trim()).filter(Boolean)) {
        const ar = hasAr(seg)
        if (seg.length <= 84) {
          parts.push(ar
            ? `<text x="${R}" y="${y}" ${rtlAttrs} class="v ar">${esc(seg)}</text>`
            : `<text direction="ltr" x="${R}" y="${y}" text-anchor="end" class="v">${esc(seg)}</text>`)
          y += ar ? 22 : 19
        } else {
          const w = ar ? wrap(seg, 66, R, y, 22, { rtl: true, cls: 'v ar' }) : wrap(seg, 84, PAD, y, 19, { cls: 'v' })
          parts.push(w.svg)
          y += w.lines * (ar ? 22 : 19)
        }
      }
      y += 10
      return
    }
    parts.push(`<text direction="ltr" x="${R}" y="${y}" text-anchor="end" class="${vcls(v)}">${val(v, label_ar)}</text>`)
    y += 28
  }

  // Header — names (English left, Arabic right on its own line)
  parts.push(`<text direction="ltr" x="${PAD}" y="${y}" class="name-en">${esc(d.product_name || 'Product name')}</text>`)
  parts.push(`<text x="${R}" y="${y + 32}" ${rtlAttrs} class="name-ar">${d.product_name_ar ? esc(d.product_name_ar) : missing('اسم المنتج')}</text>`)
  y += 56
  parts.push(`<line x1="${PAD}" y1="${y}" x2="${R}" y2="${y}" class="rule"/>`)
  y += 26

  // Net content
  row('Net content / المحتوى الصافي:', d.net_content, 'الوزن/الحجم الصافي')
  y += 2

  // Ingredients — Arabic block (mandatory) then the English block, each in its own direction.
  parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="hd-ar">المكوّنات</text>`)
  parts.push(`<text direction="ltr" x="${PAD}" y="${y}" class="hd">Ingredients</text>`)
  y += 24
  const ingAr = d.ingredients_ar || (hasAr(d.ingredients) ? d.ingredients : null)
  const ingEn = d.ingredients && !hasAr(d.ingredients) ? d.ingredients : null
  if (ingAr) { const w = wrap(ingAr, 66, R, y, 22, { rtl: true, cls: 'v ar' }); parts.push(w.svg); y += w.lines * 22 + 6 }
  if (ingEn) { const w = wrap(ingEn, 84, PAD, y, 19, { cls: 'v' }); parts.push(w.svg); y += w.lines * 19 + 6 }
  if (!ingAr && !ingEn) { parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="v ar">${missing('قائمة المكوّنات بالعربية')}</text>`); y += 26 }

  // Allergen declaration — the fixed "Contains …" pattern, highlighted.
  const alAr = d.allergens_ar || (hasAr(d.allergens) ? d.allergens : null)
  const alEn = d.allergens && !hasAr(d.allergens) ? d.allergens : null
  if (alAr || alEn) {
    y += 4
    const h = 12 + (alAr ? 22 : 0) + (alEn ? 20 : 0)
    parts.push(`<rect x="${PAD}" y="${y - 4}" width="${R - PAD}" height="${h}" class="warn"/>`)
    let yy = y + 14
    if (alAr) { parts.push(`<text x="${R - 8}" y="${yy}" ${rtlAttrs} class="warn-tx ar">${esc(alAr)}</text>`); yy += 22 }
    if (alEn) { parts.push(`<text direction="ltr" x="${PAD + 8}" y="${yy}" class="warn-tx">${esc(alEn)}</text>`) }
    y += h + 8
  }

  // Nutrition table (if present)
  const n = d.nutrition
  if (n && n.rows && n.rows.length) {
    y += 8
    parts.push(`<text direction="ltr" x="${PAD}" y="${y}" class="hd">Nutrition Facts</text>`)
    parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="hd-ar">الحقائق الغذائية</text>`)
    y += 10
    const tx = PAD, tw = R - PAD, cols = Math.min(n.columns?.length || 1, 3)
    const rowH = 22
    // English name on the left edge, Arabic on the right edge, values centred between them.
    // This holds whether a row has one language or both.
    const side = 150, mid0 = tx + side, colW = (tw - side * 2) / cols
    const cut = (t: string, m: number) => (t.length > m ? t.slice(0, m - 1) + '…' : t)
    const split = (label: string) => {
      const parts2 = String(label ?? '').split(/\s*\/\s*/).map(x => x.trim()).filter(Boolean)
      return { ar: parts2.find(hasAr) ?? '', en: parts2.find(x => !hasAr(x)) ?? '' }
    }
    parts.push(`<rect x="${tx}" y="${y}" width="${tw}" height="${rowH}" class="th"/>`)
    ;(n.columns || []).slice(0, cols).forEach((c, i) => {
      parts.push(`<text direction="ltr" x="${mid0 + colW * i + colW / 2}" y="${y + 15}" text-anchor="middle" class="tv">${esc(c)}</text>`)
    })
    y += rowH
    n.rows.slice(0, 14).forEach((r, ri) => {
      if (ri % 2) parts.push(`<rect x="${tx}" y="${y}" width="${tw}" height="${rowH}" class="tr"/>`)
      const nm = split(r.label)
      if (nm.en) parts.push(`<text direction="ltr" x="${tx + 8}" y="${y + 15}" class="tv">${esc(cut(nm.en, 20))}</text>`)
      if (nm.ar) parts.push(`<text x="${R - 8}" y="${y + 15}" ${rtlAttrs} class="tv ar">${esc(cut(nm.ar, 18))}</text>`)
      ;(r.values || []).slice(0, cols).forEach((v, i) => {
        parts.push(`<text direction="ltr" x="${mid0 + colW * i + colW / 2}" y="${y + 15}" text-anchor="middle" class="tv">${esc(v)}</text>`)
      })
      y += rowH
    })
    parts.push(`<rect x="${tx}" y="${y - rowH * (Math.min(n.rows.length, 14) + 1)}" width="${tw}" height="${rowH * (Math.min(n.rows.length, 14) + 1)}" class="tbox"/>`)
    y += 12
  }

  // Dates · storage · origin · importer
  parts.push(`<line x1="${PAD}" y1="${y}" x2="${R}" y2="${y}" class="rule-soft"/>`); y += 26
  row('Production / تاريخ الإنتاج:', d.production_date, 'تاريخ الإنتاج')
  row('Expiry / تاريخ الانتهاء:', d.expiry_date, 'تاريخ الانتهاء')
  row('Storage / ظروف التخزين:', d.storage, 'ظروف التخزين')
  row('Country of origin / بلد المنشأ:', d.origin_ar || d.country_of_origin, 'بلد المنشأ')
  row('Importer / المستورد:', d.importer, 'اسم وعنوان المستورد')

  // Sulfite declaration
  if (d.has_sulfites) {
    parts.push(`<rect x="${PAD}" y="${y - 4}" width="${R - PAD}" height="26" class="warn"/>`)
    parts.push(`<text x="${R - 8}" y="${y + 13}" ${rtlAttrs} class="warn-tx ar">يحتوي على سلفايت (E220–E228)</text>`)
    parts.push(`<text direction="ltr" x="${PAD + 8}" y="${y + 13}" class="warn-tx">Contains sulphites</text>`); y += 34
  }

  y += 6
  parts.push(`<line x1="${PAD}" y1="${y}" x2="${R}" y2="${y}" class="rule-soft"/>`); y += 18
  parts.push(`<text direction="ltr" x="${W / 2}" y="${y}" text-anchor="middle" class="foot">UAE.S 9 (GSO 9) template — verify all fields before printing · قالب مطابق للمواصفة، تحقّق قبل الطباعة</text>`)
  y += 24

  const H = Math.max(560, y + PAD)
  // Font stack: the site's Poppins/Noto Sans Arabic CSS variables when embedded in a page,
  // then the same faces by name, then Arial (which carries Arabic glyphs) for a standalone file.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" direction="ltr" style="direction:ltr${opts.fluid ? ';width:100%;height:auto;display:block' : ''}" font-family="var(--font-en), Poppins, var(--font-ar), 'Noto Sans Arabic', Arial, sans-serif">
  <style>
    .ar{font-family:var(--font-ar),'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif}
    .name-en{font-size:24px;font-weight:800;fill:#111}
    .name-ar{font-size:24px;font-weight:700;fill:#111;font-family:var(--font-ar),'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif}
    .hd{font-size:13px;font-weight:800;fill:#c2410c;text-transform:uppercase;letter-spacing:.5px}
    .hd-ar{font-size:15px;font-weight:700;fill:#c2410c;font-family:var(--font-ar),'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif}
    .lbl{font-size:12px;fill:#6b7280}
    .v{font-size:13px;fill:#111}
    .v.ar{font-size:14px}
    .missing{fill:#ef4444;font-style:italic}
    .foot{font-size:10px;fill:#9ca3af}
    .rule{stroke:#111;stroke-width:2}
    .rule-soft{stroke:#e5e7eb;stroke-width:1}
    .th{fill:#f3f4f6}.tr{fill:#fafafa}.tbox{fill:none;stroke:#e5e7eb;stroke-width:1}
    .tv{font-size:11px;fill:#374151}
    .warn{fill:#fef2f2;stroke:#fecaca;stroke-width:1}.warn-tx{font-size:12px;font-weight:700;fill:#b91c1c}
  </style>
  <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="10" fill="#fff" stroke="#111" stroke-width="1.5"/>
  ${parts.join('\n  ')}
</svg>`
}

/**
 * Arabic ADD-ON sticker: only the Arabic mandatory fields, for an imported product whose own label
 * is foreign. Arabic only and right-to-left. Nothing is translated here: a field with no Arabic
 * value shows a red placeholder, so the importer supplies the Arabic text instead of the tool guessing it.
 * Per the secondary sources reviewed (Dec 2026, older USDA and consultancy pages): a translation sticker
 * needs prior approval, is applied before export (not on arrival), must not cover or contradict the
 * original, and must not carry the production/expiry dates. Whether it is accepted is the authority's call.
 */
export function buildArabicStickerSVG(d: LabelData, opts: { fluid?: boolean } = {}): string {
  const W = 520, PAD = 24, R = W - PAD
  const parts: string[] = []
  let y = 44
  const missing = (ar: string) => `<tspan class="missing">— ${esc(ar)} —</tspan>`
  const arOnly = (v: unknown) => (v && hasAr(v) ? String(v).trim() : '')
  // a bilingual value ("English · عربي") keeps only its Arabic part
  const arPart = (v: unknown) => {
    const s = String(v ?? '').trim()
    if (!s) return ''
    return s.split(' · ').map(x => x.trim()).find(hasAr) ?? (hasAr(s) ? s : '')
  }
  const block = (label: string, value: string, placeholder: string, big = false) => {
    parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="lbl ar">${esc(label)}</text>`)
    y += 21
    if (!value) { parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="v ar">${missing(placeholder)}</text>`); y += 26; return }
    const w = wrap(value, big ? 40 : 62, R, y, 22, { rtl: true, cls: big ? 'v ar big' : 'v ar' })
    parts.push(w.svg); y += w.lines * 22 + 8
  }

  parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="name-ar">${d.product_name_ar ? esc(d.product_name_ar) : missing('اسم المنتج بالعربية')}</text>`)
  y += 14
  parts.push(`<line x1="${PAD}" y1="${y}" x2="${R}" y2="${y}" class="rule"/>`); y += 26

  block('المحتوى الصافي', String(d.net_content ?? '').trim(), 'الوزن أو الحجم الصافي')
  block('المكوّنات', arOnly(d.ingredients_ar) || arOnly(d.ingredients), 'قائمة المكوّنات بالعربية')
  const al = arOnly(d.allergens_ar) || arOnly(d.allergens)
  if (al) {
    parts.push(`<rect x="${PAD}" y="${y - 6}" width="${R - PAD}" height="32" class="warn"/>`)
    parts.push(`<text x="${R - 8}" y="${y + 15}" ${rtlAttrs} class="warn-tx ar">${esc(al)}</text>`); y += 40
  }
  if (d.has_sulfites) {
    parts.push(`<rect x="${PAD}" y="${y - 6}" width="${R - PAD}" height="32" class="warn"/>`)
    parts.push(`<text x="${R - 8}" y="${y + 15}" ${rtlAttrs} class="warn-tx ar">يحتوي على سلفايت (E220–E228)</text>`); y += 40
  }
  // Dates are deliberately NOT drawn: per the sources reviewed, production and expiry dates must stay
  // printed on the original pack, not on a translation sticker.
  parts.push(`<text x="${R}" y="${y}" ${rtlAttrs} class="lbl ar">تاريخا الإنتاج والانتهاء: يبقيان مطبوعين على العبوة الأصلية</text>`); y += 26
  block('ظروف التخزين', arOnly(d.storage), 'ظروف التخزين بالعربية')
  block('بلد المنشأ', arOnly(d.origin_ar), 'بلد المنشأ بالعربية')
  block('المستورد', arPart(d.importer), 'اسم وعنوان المستورد بالعربية')

  y += 2
  parts.push(`<text direction="ltr" x="${W / 2}" y="${y}" text-anchor="middle" class="foot">ملصق عربي إضافي — يلزمه اعتماد مسبق من الجهة، ويُلصق قبل التصدير</text>`)
  y += 22
  const H = y + PAD
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" direction="ltr" style="direction:ltr${opts.fluid ? ';width:100%;height:auto;display:block' : ''}" font-family="var(--font-ar), 'Noto Sans Arabic', 'Segoe UI', Tahoma, Arial, sans-serif">
  <style>
    .ar{font-family:var(--font-ar),'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif}
    .name-ar{font-size:24px;font-weight:700;fill:#111;font-family:var(--font-ar),'Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif}
    .lbl{font-size:12px;fill:#6b7280}
    .v{font-size:14px;fill:#111}
    .missing{fill:#ef4444;font-style:italic}
    .foot{font-size:10px;fill:#9ca3af}
    .rule{stroke:#111;stroke-width:2}
    .warn{fill:#fef2f2;stroke:#fecaca;stroke-width:1}.warn-tx{font-size:13px;font-weight:700;fill:#b91c1c}
  </style>
  <rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="8" fill="#fff" stroke="#111" stroke-width="1.5"/>
  ${parts.join('\n  ')}
</svg>`
}

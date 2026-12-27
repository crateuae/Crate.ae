/**
 * DETERMINISTIC compliance engine.
 *
 * The old checker asked an AI (temperature ~1.0) to "check compliance", so it
 * invented a DIFFERENT subset of findings every run — you'd fix one set, re-run,
 * and get another. This engine is pure code: it evaluates the fixed rule catalog
 * (compliance_rules) against the product input, so the SAME input always yields
 * the SAME complete result. No randomness, nothing left out.
 *
 * Each rule's `field_to_check` maps to a deterministic evaluator below.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export interface ComplianceInput {
  product_class: string
  product_name: string
  product_name_ar?: string // the scanner returns the Arabic name separately
  ingredients?: string
  label_text?: string
  caffeine_mg_per_100ml?: number
  has_sulfites?: boolean
}

export interface RuleResult {
  clause: string
  field: string
  requirement_en: string
  requirement_ar: string
  status: 'pass' | 'fail' | 'review' | 'na'
  note?: string      // Arabic note shown by the UI
  note_en?: string
  note_ar?: string
}

export interface ComplianceResult {
  standard: string
  product_class: string // the class whose rules were applied
  verdict: 'registerable' | 'not_registerable' | 'needs_review'
  passed: RuleResult[]
  failed: RuleResult[]
  review: RuleResult[]
  na: RuleResult[]
  missing_count: number
  summary_ar: string
  summary_en: string
  deterministic: true
}

interface Rule {
  product_class: string
  clause: string
  field_to_check: string
  requirement_en: string
  requirement_ar: string
  is_mandatory: boolean
}

// A product class inherits the label rules of its base classes.
const CLASS_CHAIN: Record<string, string[]> = {
  food_general:    ['food_general'],
  beverage_general:['food_general', 'beverage_general'],
  beverage_energy: ['food_general', 'beverage_general', 'beverage_energy'],
  dairy:           ['food_general', 'dairy'],
}

const hasArabic = (s: string) => /[؀-ۿ]/.test(s)
// One spelling for matching: lower case, no tashkeel or tatweel, Arabic-Indic and Persian digits
// as 0-9, Arabic percent and decimal signs as % and '.'.
const norm = (s?: string) => (s ?? '')
  .toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
  .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
  .replace(/\u066A/g, '%')
  .replace(/\u066B/g, '.')

// A metric quantity such as "330 ml" or "200 جم". The unit must end there: "5 g" yes, "5 grapes" no.
const QTY = String.raw`\d+(?:[.,]\d+)?\s*(?:(?:ml|cl|l|kg|g|gr|gm|gms|grams?|lit(?:er|re)s?)(?![a-z])|(?:ملليلتر|مليلتر|مللي|ملل|مل|لتر|كيلوغرام|كيلوجرام|كجم|كغم|كغ|جرام|غرام|جم|غم|غ|سم3)(?![\u0621-\u064A]))`
const NET_WORD = String.raw`(?:الوزن|المحتوى|الحجم|الكمية|صافي|الصافي|(?<![a-z])net)`
const IMPERIAL = String.raw`(?:\d+(?:[.,]\d+)?\s*(?:fl\.?\s*)?(?:oz|lbs?)[^\d]{0,15})?` // "Net Wt. 7 oz (200 g)"
const QTY_RE = new RegExp(QTY)
const NET_RE = new RegExp(`${NET_WORD}[^\\d]{0,30}${IMPERIAL}${QTY}|${QTY}\\s*\\(?(?:net(?![a-z])|صافي)`)
// "per 100 g" is the basis of the nutrition table and a serving size is not the pack size.
const BASIS_RE = new RegExp(`(?:لكل|في كل|كل|per|حجم الحصة|serving size)\\s*:?\\s*${QTY}`, 'g')

// UAE.S 1926:2015 clause 8.1.1: every group must be named, not just one of them.
const WARNING_GROUPS: { ar: string; en: string; re: RegExp }[] = [
  { ar: 'الحوامل', en: 'pregnant women', re: /حامل|حوامل|pregnan/ },
  { ar: 'المرضعات', en: 'nursing mothers', re: /مرضع|رضاعة|nursing|breast-?\s?feeding|lactating/ },
  { ar: 'من هم دون 16 سنة', en: 'under-16s', re: /(?:دون|تحت|[أا]قل من)[^.]{0,15}16|16\s*(?:سنة|عام)|(?:under|below)[^.]{0,15}16/ },
  { ar: 'ذوو الحساسية للكافيين', en: 'caffeine-sensitive people', re: /حساس[^.]{0,30}كاف(?:يين|ين)|sensitiv[^.]{0,15}caffeine|caffeine[ -]sensitiv/ },
  { ar: 'مرضى القلب', en: 'people with heart conditions', re: /قلب|heart|cardiac/ },
]

// ── Deterministic evaluators, keyed by field_to_check ──────────────────────────
// Each returns 'pass' | 'fail' | 'review' | 'na' from the input alone.
const EVALUATORS: Record<string, (i: ComplianceInput) => { status: RuleResult['status']; note_en?: string; note_ar?: string }> = {
  label_product_name: (i) => {
    const t = norm(i.label_text)
    if (!t) return { status: 'review', note_en: 'No label text provided — confirm the product name appears on the label.', note_ar: 'لم يُدخل نص البطاقة — تأكد من ظهور اسم المنتج على البطاقة.' }
    const names = [i.product_name, i.product_name_ar].map(n => norm(n).trim().split(/\s+/)[0]).filter(Boolean)
    return names.some(n => t.includes(n))
      ? { status: 'pass' }
      : { status: 'review', note_en: 'Product name not detected in the label text.', note_ar: 'لم يُكتشف اسم المنتج في نص البطاقة.' }
  },
  dates_in_arabic: (i) => arabicSection(i.label_text, /تاريخ|الإنتاج|إنتاج|انتهاء|الصلاحية|الانتهاء/,
    'Production & expiry dates must appear in Arabic.', 'يجب أن تظهر تواريخ الإنتاج والانتهاء باللغة العربية.'),
  storage_in_arabic: (i) => arabicSection(i.label_text, /يحفظ|التخزين|تخزين|ظروف الحفظ|بارد|جاف/,
    'Storage conditions must appear in Arabic.', 'يجب أن تظهر ظروف التخزين باللغة العربية.'),
  storage_temp_arabic: (i) => arabicSection(i.label_text, /يحفظ|درجة الحرارة|مبرد|التخزين|°|مئوية/,
    'Storage temperature must be specified in Arabic.', 'يجب تحديد درجة حرارة التخزين باللغة العربية.'),
  // Table-specific Arabic terms only — NOT 'سكر'/'دهون' which also appear in the
  // ingredients list (would cause a false pass when only the ingredients are Arabic).
  nutrition_in_arabic: (i) => arabicSection(i.label_text, /القيمة الغذائية|الحقائق الغذائية|القيمة الغذائيه|السعرات الحرارية|السعرات|القيمة المرجعية|الطاقة \(/,
    'Nutrition facts must appear in Arabic.', 'يجب أن تظهر الحقائق الغذائية باللغة العربية.'),
  ingredients_in_arabic: (i) => arabicSection(i.label_text, /المكونات|المحتويات|مكونات/,
    'Ingredients list must appear in Arabic.', 'يجب أن تظهر قائمة المكونات باللغة العربية.'),
  net_weight: (i) => {
    const t = norm(i.label_text).replace(BASIS_RE, ' ')
    if (NET_RE.test(t)) return { status: 'pass' }
    // A bare quantity may be the pack size or a nutrition value, so a person confirms it.
    if (QTY_RE.test(t)) return { status: 'review', note_en: 'A quantity was found but not marked as net content — confirm it is the pack size.', note_ar: 'وُجدت كمية دون عبارة «الوزن الصافي» أو «المحتوى الصافي» — تأكد أنها حجم العبوة.' }
    return { status: 'fail', note_en: 'Net content in metric units (e.g. 330 ml) not detected.', note_ar: 'لم يُكتشف المحتوى الصافي بالوحدات المترية (مثال: ٣٣٠ مل).' }
  },
  country_of_origin: (i) => {
    const t = norm(i.label_text)
    // The whole word "منشأ" followed by a name; "منشأة" (facility) is a different word.
    return /(?:(?<![\u0621-\u064A])(?:ال)?منش[أاء](?![\u0621-\u064A])|صنعت? في|made in|product of|country of origin|origin\s*:)\s*[:：\-–]?\s*\p{L}{2,}/u.test(t)
      ? { status: 'pass' }
      : { status: 'fail', note_en: 'Country of origin statement not detected.', note_ar: 'لم يُكتشف بيان بلد المنشأ.' }
  },
  sulfites_declared: (i) => {
    if (!i.has_sulfites) return { status: 'na', note_en: 'Product declared free of sulfites.', note_ar: 'المنتج مُعلن خالٍ من السلفايت.' }
    const t = norm(i.label_text) + ' ' + norm(i.ingredients)
    // The clause asks for the E-number, so the name alone is not enough.
    return /(?<![a-z])e\s?-?\s?22[0-8](?!\d)/.test(t)
      ? { status: 'pass' }
      : { status: 'fail', note_en: 'Product contains sulfites but the E-number (E220–E228) is not declared on the label.', note_ar: 'المنتج يحتوي على سلفايت لكن رقم E (E220–E228) غير مُعلن على البطاقة.' }
  },
  // Energy-drink specific
  health_warning_prefix: (i) => warnKeyword(i.label_text, /تحذير\s+صحي/, 'Warnings must be preceded by "تحذير صحي" (Health warning).', 'يجب أن تسبق التحذيرات عبارة «تحذير صحي».'),
  health_warnings_groups: (i) => {
    const t = norm(i.label_text)
    if (!t.trim()) return { status: 'review', note_en: 'No label text provided — Must include the mandatory health-warning groups.', note_ar: 'لم يُدخل نص البطاقة — يجب تضمين فئات التحذير الصحي الإلزامية.' }
    const missing = WARNING_GROUPS.filter(g => !g.re.test(t))
    return missing.length === 0
      ? { status: 'pass' }
      : { status: 'fail', note_en: `Health warning does not name: ${missing.map(g => g.en).join(', ')}.`, note_ar: `التحذير الصحي لا يذكر: ${missing.map(g => g.ar).join('، ')}.` }
  },
  sleep_warning: (i) => warnKeyword(i.label_text, /النوم|قدرة على النوم|sleep/, 'Must warn that excessive consumption may reduce sleep ability.', 'يجب التحذير من أن الإفراط قد يقلل القدرة على النوم.'),
  high_caffeine_label: (i) => {
    const stated = /كافيين\s+(?:مرتفع|عالي?)|محتوى\s+(?:مرتفع|عالي?)\s+من\s+الكافيين|عالي\s+الكافيين|high caffeine/
    // An amount nobody entered is unknown, not low.
    if (i.caffeine_mg_per_100ml == null && !stated.test(norm(i.label_text))) return { status: 'review', note_en: 'Caffeine amount not entered — above 150 mg/L the label must state "High caffeine content".', note_ar: 'لم تُدخل كمية الكافيين — إذا زادت عن ١٥٠ ملغم/لتر يجب ذكر «محتوى كافيين مرتفع».' }
    const highByValue = (i.caffeine_mg_per_100ml ?? Infinity) * 10 > 150 // mg/L
    if (!highByValue) return { status: 'na', note_en: 'Caffeine ≤ 150 mg/L — high-caffeine statement not required.', note_ar: 'الكافيين ≤ ١٥٠ ملغم/لتر — بيان الكافيين العالي غير مطلوب.' }
    return warnKeyword(i.label_text, stated, 'Caffeine > 150 mg/L: must state "High caffeine content".', 'الكافيين > ١٥٠ ملغم/لتر: يجب ذكر «محتوى كافيين مرتفع».')
  },
  max_daily_consumption: (i) => warnKeyword(i.label_text, /الحد الأقصى|الاستهلاك اليومي|maximum daily|per day/, 'Must state maximum daily consumption (cans or ml).', 'يجب ذكر الحد الأقصى للاستهلاك اليومي (عبوات أو مل).'),
  // Dairy
  fat_content: (i) => {
    const t = norm(i.label_text)
    // The percentage must belong to the fat statement; any other "100%" on the pack does not count.
    const fat = String.raw`(?:دسم|دهن|دهون|fat)`, pct = String.raw`(?:\d+(?:[.,]\d+)?\s*%|%\s*\d+)`
    return new RegExp(`${fat}[^\\d%.]{0,15}${pct}|${pct}\\s*(?:من\\s+)?(?:ال)?(?:milk\\s*)?${fat}`).test(t)
      ? { status: 'pass' }
      : { status: 'fail', note_en: 'Fat content percentage not declared.', note_ar: 'لم تُعلن نسبة الدهون.' }
  },
}

/** Checks that differ by class although the field has the same name; they run beside the general one. */
const CLASS_EVALUATORS: typeof EVALUATORS = {
  'beverage_energy:label_product_name': (i) => {
    const t = norm(i.label_text)
    if (!t.trim()) return { status: 'review', note_en: 'No label text provided — the name must read "مشروب طاقة" (Energy Drink).', note_ar: 'لم يُدخل نص البطاقة — يجب أن يكون اسم المنتج «مشروب طاقة».' }
    return /مشروب\s+(?:ال|لل)?طاقة/.test(t)
      ? { status: 'pass' }
      : { status: 'fail', note_en: 'The label does not name the product "مشروب طاقة" (Energy Drink).', note_ar: 'البطاقة لا تسمّي المنتج «مشروب طاقة».' }
  },
}

/** Fields the engine checks by itself; a rule with any other field_to_check is shown as "manual review". */
export const AUTO_CHECKED_FIELDS = Object.keys(EVALUATORS)
export const PRODUCT_CLASSES = Object.keys(CLASS_CHAIN)

function arabicSection(label: string | undefined, kw: RegExp, note_en: string, note_ar: string): { status: RuleResult['status']; note_en?: string; note_ar?: string } {
  const t = label ?? ''
  if (!t.trim()) return { status: 'review', note_en: `No label text provided — ${note_en}`, note_ar: `لم يُدخل نص البطاقة — ${note_ar}` }
  if (!hasArabic(t)) return { status: 'fail', note_en: `Label has no Arabic — ${note_en}`, note_ar: `البطاقة بلا نص عربي — ${note_ar}` }
  return kw.test(t) ? { status: 'pass' } : { status: 'fail', note_en, note_ar }
}

function warnKeyword(label: string | undefined, kw: RegExp, note_en: string, note_ar: string): { status: RuleResult['status']; note_en?: string; note_ar?: string } {
  const t = norm(label)
  if (!t.trim()) return { status: 'review', note_en: `No label text provided — ${note_en}`, note_ar: `لم يُدخل نص البطاقة — ${note_ar}` }
  return kw.test(t) ? { status: 'pass' } : { status: 'fail', note_en, note_ar }
}

// A drink that calls itself an energy drink gets the energy-drink rules, whatever class was picked
// or guessed: under the general class its missing health warnings would go unnoticed.
function resolveProductClass(i: ComplianceInput): string {
  const names = norm([i.product_name, i.product_name_ar, i.label_text].join(' '))
  return i.product_class === 'beverage_general' && /مشروب\s+(?:ال)?طاق[ةه]|energy\s+drink/.test(names) ? 'beverage_energy' : i.product_class
}

export async function checkComplianceDeterministic(db: SupabaseClient, input: ComplianceInput): Promise<ComplianceResult> {
  const product_class = resolveProductClass(input)
  const classes = CLASS_CHAIN[product_class] ?? ['food_general']
  const { data, error } = await db
    .from('compliance_rules')
    .select('product_class, clause, field_to_check, requirement_en, requirement_ar, is_mandatory')
    .in('product_class', classes)
  // No rules means nothing was checked, and that must never read as "registerable".
  if (error || !data?.length) throw new Error(`compliance rules unavailable: ${error?.message ?? 'no rows'}`)
  const rules = (data as Rule[])
    // stable order: class chain, then clause, then field — so output order never shifts
    .sort((a, b) =>
      classes.indexOf(a.product_class) - classes.indexOf(b.product_class) ||
      a.clause.localeCompare(b.clause) || a.field_to_check.localeCompare(b.field_to_check))

  // de-dup identical field_to_check across inherited classes (keep first, unless the class has its own check)
  const seen = new Set<string>()
  const results: RuleResult[] = []
  for (const r of rules) {
    const classKey = `${r.product_class}:${r.field_to_check}`
    const key = classKey in CLASS_EVALUATORS ? classKey : r.field_to_check
    if (seen.has(key)) continue
    seen.add(key)
    const ev = (CLASS_EVALUATORS[key] ?? EVALUATORS[key])?.(input) ?? { status: 'review' as const, note_en: 'Manual review required.', note_ar: 'يتطلب مراجعة يدوية.' }
    results.push({ clause: r.clause, field: r.field_to_check, requirement_en: r.requirement_en, requirement_ar: r.requirement_ar, ...ev, note: ev.note_ar })
  }

  const passed = results.filter(r => r.status === 'pass')
  const failed = results.filter(r => r.status === 'fail')
  const review = results.filter(r => r.status === 'review')
  const na = results.filter(r => r.status === 'na')

  const verdict: ComplianceResult['verdict'] =
    failed.length > 0 ? 'not_registerable' : review.length > 0 ? 'needs_review' : 'registerable'

  const summary_en = failed.length
    ? `${failed.length} requirement(s) not met — fix all of them to register. ${passed.length} passed, ${review.length} to verify.`
    : review.length
    ? `No failures. ${review.length} item(s) need manual verification on the artwork. ${passed.length} passed.`
    : `All ${passed.length} applicable requirements met — registerable.`
  const summary_ar = failed.length
    ? `${failed.length} اشتراط غير مستوفٍ — عالجها كلها للتسجيل. ${passed.length} مستوفٍ، ${review.length} للتحقق.`
    : review.length
    ? `لا إخفاقات. ${review.length} بند يحتاج تحققاً يدوياً على التصميم. ${passed.length} مستوفٍ.`
    : `جميع الاشتراطات المنطبقة (${passed.length}) مستوفاة — قابل للتسجيل.`

  return { standard: 'UAE.S 9:2019', product_class, verdict, passed, failed, review, na, missing_count: failed.length, summary_ar, summary_en, deterministic: true }
}

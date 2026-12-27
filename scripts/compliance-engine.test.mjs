// Label rule engine: known cases against the 18 seed rules in supabase/schema.sql.
// Run: npm run test:compliance   (no network, no database, no extra packages)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkComplianceDeterministic } from '../src/lib/compliance/engine.ts'

const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8')
const text = "'((?:[^']|'')*)'"
const rowRe = new RegExp(`^\\s*\\((?:${text},\\s*){6}(?:true|false)\\)`, 'gm')
const rules = [...sql.matchAll(rowRe)].map(m => {
  const [product_class, , clause, requirement_en, requirement_ar, field_to_check] =
    [...m[0].matchAll(new RegExp(text, 'g'))].map(x => x[1].replaceAll("''", "'"))
  return { product_class, clause, requirement_en, requirement_ar, field_to_check, is_mandatory: true }
})
const db = { from: () => ({ select: () => ({ in: async (_c, classes) => ({ data: rules.filter(r => classes.includes(r.product_class)) }) }) }) }

const NET = 'الوزن الصافي 200 جم. '
const food = 'بسكويت الشوفان. المكونات: شوفان، سكر، زيت نباتي. الحقائق الغذائية لكل 100 جم: الطاقة 450 سعرة. تاريخ الإنتاج 01/06/2026 تاريخ الانتهاء 01/06/2027. يحفظ في مكان جاف. بلد المنشأ: تركيا. '
const HIGH = 'محتوى كافيين مرتفع. '
const energy = 'مشروب طاقة نجم. المكونات: ماء، سكر، كافيين. الحقائق الغذائية: الطاقة 45. تاريخ الإنتاج 01/06/2026 تاريخ الانتهاء 01/06/2027. يحفظ في مكان بارد. بلد المنشأ: النمسا. الوزن الصافي 250 مل. تحذير صحي: لا ينصح به للحوامل والمرضعات ومن هم دون 16 سنة ومرضى القلب وذوي حساسية الكافيين. الإفراط قد يقلل القدرة على النوم. الحد الأقصى للاستهلاك اليومي: عبوتان. '
const dairy = 'حليب المراعي الخضراء. المكونات: حليب بقري. الحقائق الغذائية: الطاقة 60. تاريخ الإنتاج 01/12/2026 تاريخ الانتهاء 10/12/2026. يحفظ مبرداً عند 4 درجة مئوية. بلد المنشأ: الإمارات. الحجم 1 لتر. '

const F = (label, extra) => ({ product_class: 'food_general', product_name: 'بسكويت الشوفان', label_text: label, ...extra })
const E = (label, extra) => ({ product_class: 'beverage_energy', product_name: 'نجم', label_text: label, caffeine_mg_per_100ml: 32, ...extra })
const D = (label) => ({ product_class: 'dairy', product_name: 'حليب المراعي', label_text: label })

// [name, input, fields that must fail, fields that must ask for a manual check]
const cases = [
  ['complete food label', F(food + NET), []],
  ['net weight in Arabic-Indic digits', F(food.replace('100', '١٠٠') + 'الوزن الصافي ٢٠٠ جم'), []],
  ['nutrition facts only in English', F(food.replace(/الحقائق.*?سعرة\./, 'Nutrition Facts: Energy 450 kcal.') + NET), ['nutrition_in_arabic']],
  ['no country of origin', F(food.replace('بلد المنشأ: تركيا.', '') + NET), ['country_of_origin']],
  ['"per 100 g" is not a net weight', F(food), ['net_weight']],
  ['packing facility is not an origin', F(food.replace('بلد المنشأ: تركيا.', 'منشأة التعبئة رقم 12.') + NET), ['country_of_origin']],
  ['sulfites named without an E-number', F(food + NET + 'يحتوي على سلفايت', { has_sulfites: true }), ['sulfites_declared']],
  ['complete energy drink label', E(energy + HIGH), []],
  ['energy drink without the warning groups', E(energy.replace(/لا ينصح.*?الكافيين\./, '') + HIGH), ['health_warnings_groups']],
  ['energy drink not named as one', E(energy.replace('مشروب طاقة نجم', 'نجم مشروب منعش') + HIGH), ['label_product_name']],
  ['complete dairy label', D(dairy + 'نسبة الدهون 3%'), []],
  ['"100%" recyclable is not a fat percentage', D(dairy + 'عبوة قابلة للتدوير 100%'), ['fat_content']],
  // neighbours of the cases above
  ['sulfites with an E-number', F(food + NET + 'يحتوي على سلفايت (E220–E228)', { has_sulfites: true }), []],
  ['bilingual net content and origin', F(food.replace('بلد المنشأ: تركيا.', 'Country of origin / بلد المنشأ: تركيا') + 'Net Wt. 7 oz (200 g)'), []],
  ['"صُنع في" with tashkeel', F(food.replace('بلد المنشأ: تركيا.', 'صُنع في تركيا.') + NET), []],
  ['origin heading left empty', F(NET + food.replace('بلد المنشأ: تركيا.', 'بلد المنشأ:')), ['country_of_origin']],
  ['bare quantity goes to a person', F(food + '200 جم'), [], ['net_weight']],
  ['one warning group missing', E(energy.replace('ومرضى القلب ', '') + HIGH), ['health_warnings_groups']],
  ['no high-caffeine statement', E(energy), ['high_caffeine_label']],
  ['caffeine amount not entered', E(energy, { caffeine_mg_per_100ml: undefined }), [], ['high_caffeine_label']],
  ['caffeine not entered but the statement is there', E(energy + HIGH, { caffeine_mg_per_100ml: undefined }), []],
  ['low caffeine needs no statement', E(energy, { caffeine_mg_per_100ml: 10 }), []],
  ['"تحذير" without "صحي"', E(energy.replace('تحذير صحي', 'تحذير') + HIGH), ['health_warning_prefix']],
  ['fat percentage before the word, Arabic digits', D(dairy + '٣٪ دسم'), []],
  ['English name, Arabic name on the label', E(energy + HIGH, { product_name: 'Star Energy', product_name_ar: 'نجم' }), []],
  ['neither name is on the label', E(energy + HIGH, { product_name: 'Star', product_name_ar: 'قمر' }), [], ['label_product_name']],
  ['energy drink filed as a general beverage', E(energy.replace(/لا ينصح.*?الكافيين\./, '') + HIGH, { product_class: 'beverage_general' }), ['health_warnings_groups']],
  ['plain beverage stays a general beverage', E(energy.replace('مشروب طاقة نجم', 'نجم').replace(/تحذير صحي.*/, ''), { product_class: 'beverage_general' }), []],
  ['fat in grams is not a percentage', D(dairy + 'الدهون 3 جم'), ['fat_content']],
]

test('the 18 seed rules are read', () => assert.equal(rules.length, 18))

for (const [name, input, failed, review = []] of cases) {
  test(name, async () => {
    const r = await checkComplianceDeterministic(db, input)
    assert.deepEqual(r.failed.map(x => x.field).sort(), [...failed].sort(), 'failed')
    assert.deepEqual(r.review.map(x => x.field).sort(), [...review].sort(), 'review')
    assert.equal(r.verdict, failed.length ? 'not_registerable' : review.length ? 'needs_review' : 'registerable')
  })
}

for (const [name, reply] of [
  ['the rules query fails', { data: null, error: { message: 'timeout' } }],
  ['the rules table is empty', { data: [], error: null }],
]) {
  test(`${name}: no verdict is given`, () => {
    const broken = { from: () => ({ select: () => ({ in: async () => reply }) }) }
    return assert.rejects(checkComplianceDeterministic(broken, F(food + NET)), /rules unavailable/)
  })
}

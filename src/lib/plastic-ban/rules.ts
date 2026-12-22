// UAE single-use plastics: item x material -> outcome. Data, not logic, so a correction is one edit.
// Basis: Dubai Municipality's official notice of 24 Dec 2025 (read directly) confirms the plastic items
// below and that Dubai's Resolution 124/2023 aligns with federal Cabinet Resolution 380/2022. The
// resolution TEXT could not be opened, so what the notice only calls "approved alternative materials"
// (PLA, recycled) and any exemptions stay 'check' and not 'ok'. Re-verify before relying on a verdict.
export type Material = 'plastic' | 'pla' | 'recycled' | 'other'
export type Verdict = 'restricted' | 'check' | 'notcovered'

export const ITEMS = [
  { id: 'cup',   en: 'Beverage cups',                 ar: 'أكواب المشروبات' },
  { id: 'lid',   en: 'Cup lids',                      ar: 'أغطية الأكواب' },
  { id: 'plate', en: 'Plates',                        ar: 'الأطباق' },
  { id: 'cutlery', en: 'Cutlery (fork, spoon, knife, chopsticks)', ar: 'أدوات المائدة (شوكة، ملعقة، سكين، عيدان)' },
  { id: 'straw', en: 'Straws and stirrers',           ar: 'الشفاطات والمحرّكات' },
  { id: 'buds',  en: 'Cotton buds',                    ar: 'أعواد القطن' },
  { id: 'cover', en: 'Table covers',                  ar: 'مفارش الطاولات' },
  { id: 'foam',  en: 'Polystyrene (foam) food containers', ar: 'علب الطعام من البوليسترين' },
  { id: 'bag50', en: 'Bags under 50 microns',         ar: 'أكياس أقل من 50 ميكرون' },
  { id: 'bag',   en: 'Bags 50 microns or thicker',    ar: 'أكياس 50 ميكرون فأكثر' },
] as const
export type ItemId = typeof ITEMS[number]['id']

export const MATERIALS: { id: Material; en: string; ar: string }[] = [
  { id: 'plastic',  en: 'Conventional plastic', ar: 'بلاستيك تقليدي' },
  { id: 'pla',      en: 'PLA / plant-based',    ar: 'PLA / نباتي المصدر' },
  { id: 'recycled', en: 'Recycled plastic',     ar: 'بلاستيك مُعاد تدويره' },
  { id: 'other',    en: 'Paper, wood or other non-plastic', ar: 'ورق أو خشب أو مادة غير بلاستيكية' },
]

export function verdict(item: ItemId, m: Material): Verdict {
  if (m === 'other') return 'notcovered'
  if (item === 'bag') return 'check'                      // thick bags: separate rules by emirate
  if (m === 'plastic') return 'restricted'
  if (item === 'foam') return 'restricted'                // polystyrene is named explicitly
  return 'check'                                          // PLA / recycled: conditional on approval and proof
}

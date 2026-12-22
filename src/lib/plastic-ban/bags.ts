// Bags. Confirmed (Dubai Municipality notice, read directly): plastic single-use bags banned in Dubai
// from 1 Jan 2024, and the ban extended to ALL single-use bags from 1 Jun 2024. Federal <50 micron
// restriction and the exemption list (medicine, refuse, thin fresh-food wrap, large garment/electronics/
// toy bags) come from press coverage only, so those stay 'check'. Re-verify against the resolution text.
export type BagKind = 'carrier' | 'refuse' | 'medicine' | 'fresh' | 'large'
export type BagMat = 'plastic' | 'biodeg' | 'paper' | 'fabric'
export type Thick = 'thin' | 'thick'
export type BagVerdict = 'restricted' | 'check' | 'notcovered'

export const KINDS: { id: BagKind; en: string; ar: string }[] = [
  { id: 'carrier',  en: 'Shopping / carrier bag',           ar: 'كيس تسوق' },
  { id: 'refuse',   en: 'Refuse (garbage) bag',             ar: 'كيس نفايات' },
  { id: 'medicine', en: 'Medicine bag',                     ar: 'كيس أدوية' },
  { id: 'fresh',    en: 'Very thin wrap for fresh food',    ar: 'لفافة رقيقة للأغذية الطازجة' },
  { id: 'large',    en: 'Large bag (clothes, electronics, toys)', ar: 'كيس كبير (ملابس، إلكترونيات، ألعاب)' },
]
export const MATS: { id: BagMat; en: string; ar: string }[] = [
  { id: 'plastic', en: 'Plastic', ar: 'بلاستيك' },
  { id: 'biodeg',  en: 'Biodegradable / compostable plastic', ar: 'بلاستيك قابل للتحلل' },
  { id: 'paper',   en: 'Paper', ar: 'ورق' },
  { id: 'fabric',  en: 'Reusable fabric / woven', ar: 'قماش أو منسوج قابل لإعادة الاستخدام' },
]

export function bagVerdict(kind: BagKind, mat: BagMat, thick: Thick): BagVerdict {
  if (mat === 'fabric') return 'notcovered'
  if (kind !== 'carrier') return 'check'                     // exemption list is press-sourced only
  if ((mat === 'plastic' || mat === 'biodeg') && thick === 'thin') return 'restricted'
  return 'check'
}

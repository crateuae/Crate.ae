/**
 * The pre-filled message of the floating WhatsApp button. It names the page the visitor is on, and
 * the product where the page has one, so an inquiry says what it is about.
 *
 * A page declares its product with `data-wa-product` on its heading (product pages, /source/*).
 */
const PHONE = '971543000415'
const SITE = 'https://www.crate.ae'

export function whatsappMessage(isAr: boolean, pathname: string, product?: string | null): string {
  const name = product?.replace(/\s+/g, ' ').trim()
  const opening = name
    ? (isAr ? `مرحباً Crate، أرغب في الاستفسار عن هذا المنتج: ${name}` : `Hello Crate, I'd like to ask about this product: ${name}`)
    : (isAr ? 'مرحباً Crate، أرغب في الاستفسار عن فرص الاستيراد والتوريد.' : "Hello Crate, I'd like to ask about import & supply opportunities.")
  return `${opening}\n${isAr ? 'الصفحة:' : 'Page:'} ${SITE}${pathname}`
}

export const whatsappHref = (isAr: boolean, pathname: string, product?: string | null) =>
  `https://wa.me/${PHONE}?text=${encodeURIComponent(whatsappMessage(isAr, pathname, product))}`

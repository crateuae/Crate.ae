/**
 * Server-only HTML handling for Mail.
 *
 * Inbound HTML is untrusted. It is (1) cleaned here — no scripts, frames, forms, event handlers,
 * javascript:/vbscript: links — and (2) shown only inside a sandboxed iframe with a strict CSP
 * (components/mail/SafeHtmlFrame): no script runs, nothing loads from the network unless the
 * admin presses "Show images" (remote images are mostly tracking pixels).
 *
 * Outbound HTML (written in the dashboard editor) is cleaned with a tighter allow-list so what we
 * send is plain, email-client-safe markup.
 */
import sanitizeHtml from 'sanitize-html'

const BLOCK_SCHEMES = ['http', 'https', 'mailto', 'tel']

const INBOUND: sanitizeHtml.IOptions = {
  allowedTags: [
    'html', 'body', 'style', 'div', 'span', 'p', 'br', 'hr', 'a', 'img', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'small', 'big',
    'sub', 'sup', 'font', 'center', 'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col', 'section', 'article', 'header', 'footer', 'main',
  ],
  allowedAttributes: {
    '*': ['style', 'align', 'valign', 'dir', 'lang', 'width', 'height', 'bgcolor', 'color', 'class', 'title', 'border', 'cellpadding', 'cellspacing', 'colspan', 'rowspan'],
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height'],
    font: ['face', 'size', 'color'],
  },
  allowedSchemes: BLOCK_SCHEMES,
  allowedSchemesByTag: { img: ['http', 'https', 'data', 'cid'] },
  allowProtocolRelative: false,
  // <style> is allowed on purpose: the frame has no scripts and a CSP that blocks network loads.
  allowVulnerableTags: true,
  transformTags: {
    a: (_tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer nofollow' } }),
  },
}

const OUTBOUND: sanitizeHtml.IOptions = {
  allowedTags: ['div', 'span', 'p', 'br', 'hr', 'a', 'img', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'blockquote', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'table', 'tbody', 'tr', 'td', 'th'],
  allowedAttributes: { '*': ['style', 'dir', 'align'], a: ['href', 'target'], img: ['src', 'alt', 'width', 'height'], td: ['colspan', 'rowspan', 'valign'] },
  allowedSchemes: BLOCK_SCHEMES,
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
  exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src,
}

export interface CleanHtml { html: string; remoteImages: number }

/** Clean an inbound email body for display. Empty string when there is nothing to show. */
export function cleanInboundHtml(raw: string | null | undefined): CleanHtml {
  if (!raw || !raw.trim()) return { html: '', remoteImages: 0 }
  const html = sanitizeHtml(raw.slice(0, 600_000), INBOUND)
  const remoteImages = (html.match(/<img\b[^>]*\bsrc\s*=\s*["']?https?:/gi) ?? []).length
  return { html, remoteImages }
}

/** Clean HTML written in the dashboard before it is sent. */
export function cleanOutboundHtml(raw: string): string {
  return sanitizeHtml(raw.slice(0, 200_000), OUTBOUND).trim()
}

/** Wrap a message body (already clean) in the frame every outbound email uses. */
export function wrapOutbound(bodyHtml: string, signature = ''): string {
  return `<div dir="auto" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#1f2430">${bodyHtml}</div>${signature}`
}

/** Editor HTML → text/plain part that keeps paragraphs, line breaks, list bullets and link targets. */
export function htmlToPlain(html: string): string {
  return html
    .replace(/<a\b[^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => (label.replace(/<[^>]+>/g, '').trim() === href ? href : `${label} (${href})`))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '• ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|ul|ol)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/g, "'").replace(/&amp;/gi, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

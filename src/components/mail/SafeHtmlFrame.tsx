'use client'
/**
 * Shows an email's HTML safely. The html MUST already be cleaned on the server (lib/mail/html).
 * Extra layers here:
 *  - sandboxed iframe WITHOUT allow-scripts → no script can run, whatever slipped through;
 *  - CSP inside the frame: nothing loads from the network (no tracking pixels, no remote CSS/fonts)
 *    unless `allowImages`, which only opens https/http images;
 *  - links open in a new tab, outside the sandbox.
 * allow-same-origin (with scripts still off) only lets this component measure the height.
 */
import { useCallback, useRef, useState } from 'react'

export default function SafeHtmlFrame({ html, allowImages = false, maxHeight = 640 }: { html: string; allowImages?: boolean; maxHeight?: number }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [h, setH] = useState(160)
  const csp = `default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data: cid:${allowImages ? ' https: http:' : ''}; form-action 'none'`
  const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank">` +
    `<style>html,body{margin:0;padding:0;background:#fff}body{font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#1f2430;overflow-wrap:anywhere;padding:4px 2px}img{max-width:100%;height:auto}table{max-width:100%}</style>` +
    `</head><body>${html}</body></html>`

  const measure = useCallback(() => {
    const d = ref.current?.contentDocument
    if (d?.body) setH(Math.min(maxHeight, Math.max(60, d.documentElement.scrollHeight + 4)))
  }, [maxHeight])

  return (
    <iframe ref={ref} title="email" srcDoc={doc} onLoad={measure}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      className="w-full rounded-lg border border-slate-100 bg-white" style={{ height: h }} />
  )
}

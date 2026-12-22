'use client'
/**
 * Light formatted editor for Mail replies: bold, italic, underline, lists, quote, link, direction,
 * clear formatting. Produces HTML; the server cleans it (lib/mail/html.cleanOutboundHtml) before
 * sending, and derives the text/plain part from it. Uncontrolled after mount — remount with a new
 * `key` to reset (e.g. after sending).
 */
import { useEffect, useRef, useState } from 'react'
import { Bold, Italic, Underline, List, ListOrdered, Quote, Link2, RemoveFormatting, ArrowLeftRight } from 'lucide-react'

/** Plain text → editor HTML (drafts prefilled by the sections are plain text). */
export function textToEditorHtml(t: string) {
  const esc = t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
  return esc.split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('')
}

export default function MailEditor({ initialHtml, onChange, isAr, placeholder }: {
  initialHtml: string; onChange: (html: string) => void; isAr: boolean; placeholder?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [dir, setDir] = useState<'rtl' | 'ltr'>(isAr ? 'rtl' : 'ltr')

  useEffect(() => {
    if (ref.current) { ref.current.innerHTML = initialHtml; onChange(initialHtml) }
    // mount only — the editor owns its content afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const emit = () => onChange(ref.current?.innerHTML ?? '')
  const exec = (cmd: string, val?: string) => { ref.current?.focus(); document.execCommand(cmd, false, val); emit() }
  const link = () => {
    const url = window.prompt(isAr ? 'الرابط (https://…)' : 'Link (https://…)', 'https://')
    if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) exec('createLink', url.trim())
  }
  // Paste as plain text: keeps pasted mail/web formatting (and its hidden markup) out of what we send.
  const onPaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
    emit()
  }

  const B = 'w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900'
  const tools: [typeof Bold, string, () => void][] = [
    [Bold, isAr ? 'عريض' : 'Bold', () => exec('bold')],
    [Italic, isAr ? 'مائل' : 'Italic', () => exec('italic')],
    [Underline, isAr ? 'تسطير' : 'Underline', () => exec('underline')],
    [List, isAr ? 'نقاط' : 'Bullets', () => exec('insertUnorderedList')],
    [ListOrdered, isAr ? 'ترقيم' : 'Numbers', () => exec('insertOrderedList')],
    [Quote, isAr ? 'اقتباس' : 'Quote', () => exec('formatBlock', 'blockquote')],
    [Link2, isAr ? 'رابط' : 'Link', link],
    [RemoveFormatting, isAr ? 'إزالة التنسيق' : 'Clear formatting', () => exec('removeFormat')],
  ]

  return (
    <div className="rounded-xl border border-slate-200 bg-white focus-within:ring-2 focus-within:ring-orange-200 focus-within:border-orange-300 overflow-hidden">
      <div className="flex items-center gap-0.5 px-1.5 py-1 bg-slate-50 border-b border-slate-100 overflow-x-auto">
        {tools.map(([Icon, title, fn]) => (
          <button key={title} type="button" title={title} aria-label={title} onMouseDown={e => e.preventDefault()} onClick={fn} className={B}><Icon className="w-3.5 h-3.5" /></button>
        ))}
        <button type="button" onClick={() => setDir(d => (d === 'rtl' ? 'ltr' : 'rtl'))} title={isAr ? 'اتجاه النص' : 'Text direction'}
          className="ms-auto shrink-0 inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[10px] text-slate-500 hover:bg-white">
          <ArrowLeftRight className="w-3 h-3" />{dir === 'rtl' ? 'RTL' : 'LTR'}
        </button>
      </div>
      <div ref={ref} contentEditable suppressContentEditableWarning dir={dir} onInput={emit} onPaste={onPaste}
        data-placeholder={placeholder ?? (isAr ? 'اكتب رسالتك…' : 'Write your message…')}
        className="mail-editor min-h-[150px] max-h-[420px] overflow-y-auto px-3 py-2.5 text-[13px] leading-relaxed text-slate-800 focus:outline-none [overflow-wrap:anywhere]" />
      <style>{`
        .mail-editor:empty:before{content:attr(data-placeholder);color:#94a3b8;pointer-events:none}
        .mail-editor p{margin:0 0 .6em}.mail-editor ul{list-style:disc;padding-inline-start:1.4em}.mail-editor ol{list-style:decimal;padding-inline-start:1.4em}
        .mail-editor blockquote{border-inline-start:3px solid #fed7aa;padding-inline-start:.75em;color:#5b5f6b;margin:.4em 0}
        .mail-editor a{color:#ea580c;text-decoration:underline}
      `}</style>
    </div>
  )
}

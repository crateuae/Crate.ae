/**
 * crate-email-inbound — Cloudflare Email Worker for crate.ae.
 *
 * Email Routing sends mail for uae@crate.ae and info@crate.ae to this Worker. For each message:
 *   1. forward it to the mailbox (FORWARD_TO = crateuae@gmail.com), unchanged, and
 *   2. post a parsed copy (full text + HTML, attachment names) to the Crate CRM
 *      (LOG_URL = /api/webhooks/email-worker), signed with EMAIL_WORKER_SECRET.
 *
 * Delivery to the mailbox comes first; logging can never block or bounce a message.
 * Secret: `npx wrangler secret put EMAIL_WORKER_SECRET` (same value as in Vercel).
 */
import PostalMime from 'postal-mime'

const enc = new TextEncoder()
const cut = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '')

async function sign(secret, t, body) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${body}`))
  return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')
}

async function logToCrm(raw, message, env, forwardError) {
  if (!env.EMAIL_WORKER_SECRET || !env.LOG_URL) { console.log('log skipped: secret or LOG_URL missing'); return }
  let p = {}
  try { p = await PostalMime.parse(raw) } catch (e) { console.log('parse failed', String(e)) }

  const payload = JSON.stringify({
    from: p.from?.address || message.from,
    from_name: p.from?.name || '',
    envelope_from: message.from,
    to: message.to,
    reply_to: p.replyTo?.[0]?.address || '',
    cc: (p.cc || []).map(a => a.address).filter(Boolean),
    subject: p.subject || message.headers.get('subject') || '',
    date: p.date || '',
    message_id: p.messageId || message.headers.get('message-id') || '',
    in_reply_to: p.inReplyTo || '',
    text: cut(p.text, 250_000),
    html: cut(p.html, 500_000),
    attachments: (p.attachments || []).map(a => ({
      filename: a.filename || '',
      mime_type: a.mimeType || '',
      size: a.content?.byteLength || 0,
    })),
    size: message.rawSize,
    forwarded_to: forwardError ? '' : env.FORWARD_TO,
    forward_error: forwardError,
  })

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const t = Math.floor(Date.now() / 1000)
      const sig = await sign(env.EMAIL_WORKER_SECRET, t, payload)
      const r = await fetch(env.LOG_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-crate-signature': `t=${t},v1=${sig}` },
        body: payload,
        signal: AbortSignal.timeout(15_000),
      })
      if (r.ok) return
      console.log(`log attempt ${attempt}: HTTP ${r.status}`)
      if (r.status === 401 || r.status === 413) return // won't succeed on retry
    } catch (e) {
      console.log(`log attempt ${attempt}: ${String(e)}`)
    }
  }
}

export default {
  async email(message, env, ctx) {
    // message.raw is single-use: buffer it before anything else.
    const raw = await new Response(message.raw).arrayBuffer()

    let forwardError = ''
    try {
      await message.forward(env.FORWARD_TO)
    } catch (e) {
      forwardError = String(e?.message || e).slice(0, 300)
      console.log('forward failed', forwardError)
    }

    ctx.waitUntil(logToCrm(raw, message, env, forwardError))
  },
}

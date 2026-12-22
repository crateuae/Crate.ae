-- ═══════════════════════════════════════════════════════════════════════════
-- Crate — unified Mail (/dashboard/mail), 22 Dec 2026
--
-- 1) outbound_emails: every email the platform sends to one person — replies written in
--    the Mail page or in the mail panel of a request/offer, and automatic transactional
--    mail (request receipts, documents requests, order updates, tool results).
--    Campaign bulk sends stay in campaign_sends (not duplicated here); admin notifications
--    to the owner are internal and not logged.
-- 2) inbound_emails gains read / archive state and an optional link to a record.
--
-- Service-role only: RLS on with no policies (the dashboard reads through /api/admin).
-- Safe to run more than once.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.outbound_emails (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  from_email  text not null,
  to_email    text not null,
  cc          text[] not null default '{}',
  subject     text,
  body_text   text,
  body_html   text,
  kind        text not null default 'manual',
  ref_type    text,
  ref_id      text,
  in_reply_to uuid,
  resend_id   text,
  status      text not null default 'sent',
  error       text
);
create index if not exists outbound_emails_to_idx  on public.outbound_emails (to_email, created_at desc);
create index if not exists outbound_emails_ref_idx on public.outbound_emails (ref_type, ref_id);
alter table public.outbound_emails enable row level security;

alter table public.inbound_emails add column if not exists read_at     timestamptz;
alter table public.inbound_emails add column if not exists archived_at timestamptz;
alter table public.inbound_emails add column if not exists ref_type    text;
alter table public.inbound_emails add column if not exists ref_id      text;
create index if not exists inbound_emails_from_idx on public.inbound_emails (from_email, created_at desc);

-- Mail that arrived before the Mail page existed counts as read, so the unread badge starts clean.
update public.inbound_emails set read_at = now() where read_at is null and created_at < '2026-12-22';

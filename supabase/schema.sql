-- Run in Supabase SQL editor. Only the server (service role) reads/writes;
-- RLS is on with no policies, so the anon key can't touch these tables.
create table if not exists escrows (
  escrow_pda    text primary key,
  client        text not null,
  freelancer    text not null,
  title         text not null,
  criteria      jsonb not null,
  criteria_hash text not null,
  amount        bigint not null,
  created_at    timestamptz not null default now()
);

create table if not exists submissions (
  id                 bigserial primary key,
  escrow_pda         text not null references escrows(escrow_pda),
  url                text not null,
  evidence_hash      text not null,
  report             jsonb not null,
  report_hash        text not null,
  passed             boolean not null,
  injection_detected boolean not null,
  attest_sig         text,
  created_at         timestamptz not null default now()
);
create index if not exists submissions_escrow_idx on submissions (escrow_pda, created_at desc);

alter table escrows enable row level security;
alter table submissions enable row level security;

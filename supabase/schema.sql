-- ReVolt AI database schema
-- Run this file first in the Supabase SQL Editor.
-- All partner, price, and transaction data used by this project is synthetic.

create extension if not exists pgcrypto;

create table if not exists public.offtaker_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  partner_type text not null
    check (partner_type in ('SECOND_LIFE_BESS', 'REFURBISH', 'RECYCLE_B3')),
  accepted_chemistry text[] not null
    check (
      cardinality(accepted_chemistry) > 0
      and accepted_chemistry <@ array['LFP', 'NMC']::text[]
    ),
  city text not null,
  rate_per_kwh_idr integer not null check (rate_per_kwh_idr >= 0),
  logistics_base_fee_idr integer not null check (logistics_base_fee_idr >= 0),
  webhook_endpoint text not null,
  license_note text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.battery_assessments (
  id uuid primary key default gen_random_uuid(),
  vehicle_model text not null,
  chemistry text not null check (chemistry in ('LFP', 'NMC')),
  capacity_kwh numeric(6, 2) not null check (capacity_kwh > 0),
  soh_pct numeric(5, 2) not null check (soh_pct >= 0 and soh_pct <= 100),
  cycle_count integer not null check (cycle_count >= 0),
  physical_status text not null
    check (physical_status in ('NORMAL', 'LOCAL_MODULE_ISSUE', 'SWELLING_OR_LEAK')),
  workshop_city text not null,
  notes text,
  recommended_pathway text not null
    check (recommended_pathway in ('SECOND_LIFE_BESS', 'REFURBISH', 'RECYCLE_B3')),
  safety_flag boolean not null default false,
  agent_reasoning text not null,
  agent_trace_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.disposal_orders (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null
    references public.battery_assessments (id) on delete cascade,
  partner_id uuid not null
    references public.offtaker_partners (id),
  candidate_options_json jsonb not null default '[]'::jsonb,
  net_value_idr bigint not null,
  status text not null default 'PENDING_APPROVAL'
    check (status in ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
  safety_confirmed boolean not null default false,
  approved_by text,
  rejection_reason text,
  manifest_code text unique,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (status = 'PENDING_APPROVAL' and approved_at is null and manifest_code is null)
    or (status = 'APPROVED' and approved_at is not null and manifest_code is not null)
    or (status = 'REJECTED' and manifest_code is null)
  )
);

create table if not exists public.webhook_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null
    references public.disposal_orders (id) on delete cascade,
  partner_name text not null,
  endpoint_url text not null,
  payload_json jsonb not null,
  http_status integer not null default 200
    check (http_status >= 100 and http_status <= 599),
  created_at timestamptz not null default now()
);

create index if not exists offtaker_partners_type_idx
  on public.offtaker_partners (partner_type);

create index if not exists battery_assessments_created_at_idx
  on public.battery_assessments (created_at desc);

create index if not exists disposal_orders_status_created_at_idx
  on public.disposal_orders (status, created_at desc);

create index if not exists disposal_orders_assessment_id_idx
  on public.disposal_orders (assessment_id);

create index if not exists webhook_logs_created_at_idx
  on public.webhook_logs (created_at desc);

create index if not exists webhook_logs_order_id_idx
  on public.webhook_logs (order_id);

alter table public.offtaker_partners enable row level security;
alter table public.battery_assessments enable row level security;
alter table public.disposal_orders enable row level security;
alter table public.webhook_logs enable row level security;

-- The browser never accesses these tables directly. Next.js API routes use
-- the Supabase service-role key on the server after checking the demo session.
revoke all on table public.offtaker_partners from anon, authenticated;
revoke all on table public.battery_assessments from anon, authenticated;
revoke all on table public.disposal_orders from anon, authenticated;
revoke all on table public.webhook_logs from anon, authenticated;

grant select, insert, update, delete on table public.offtaker_partners to service_role;
grant select, insert, update, delete on table public.battery_assessments to service_role;
grant select, insert, update, delete on table public.disposal_orders to service_role;
grant select, insert, update, delete on table public.webhook_logs to service_role;

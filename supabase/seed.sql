-- ReVolt AI synthetic partner seed data
-- Run this file after schema.sql in the Supabase SQL Editor.
-- Every company, tariff, logistics fee, and endpoint below is fictional.

insert into public.offtaker_partners (
  name,
  partner_type,
  accepted_chemistry,
  city,
  rate_per_kwh_idr,
  logistics_base_fee_idr,
  webhook_endpoint,
  license_note
)
values
  (
    'PT Surya Daya BESS (Sintetis)',
    'SECOND_LIFE_BESS',
    array['LFP', 'NMC'],
    'Bekasi',
    520000,
    750000,
    'https://example.invalid/webhooks/surya-daya-bess',
    'Data mitra dan tarif sintetis untuk demonstrasi lomba.'
  ),
  (
    'PT Energi Mandiri PLTS (Sintetis)',
    'SECOND_LIFE_BESS',
    array['LFP', 'NMC'],
    'Jakarta',
    480000,
    900000,
    'https://example.invalid/webhooks/energi-mandiri-plts',
    'Data mitra dan tarif sintetis untuk demonstrasi lomba.'
  ),
  (
    'Sentra Rekondisi Sel EV Bandung (Sintetis)',
    'REFURBISH',
    array['NMC', 'LFP'],
    'Bandung',
    580000,
    600000,
    'https://example.invalid/webhooks/rekondisi-sel-bandung',
    'Data mitra dan tarif sintetis untuk demonstrasi lomba.'
  ),
  (
    'VoltCare Module Lab (Sintetis)',
    'REFURBISH',
    array['NMC', 'LFP'],
    'Bekasi',
    540000,
    700000,
    'https://example.invalid/webhooks/voltcare-module-lab',
    'Data mitra dan tarif sintetis untuk demonstrasi lomba.'
  ),
  (
    'PT Hijau Mineral Daur Ulang B3 (Sintetis)',
    'RECYCLE_B3',
    array['NMC', 'LFP'],
    'Bogor',
    180000,
    1200000,
    'https://example.invalid/webhooks/hijau-mineral-b3',
    'Data mitra dan tarif sintetis untuk demonstrasi lomba.'
  ),
  (
    'PT Siklus Litium Nusantara B3 (Sintetis)',
    'RECYCLE_B3',
    array['NMC', 'LFP'],
    'Bekasi',
    160000,
    1050000,
    'https://example.invalid/webhooks/siklus-litium-nusantara-b3',
    'Data mitra dan tarif sintetis untuk demonstrasi lomba.'
  )
on conflict (name) do update set
  partner_type = excluded.partner_type,
  accepted_chemistry = excluded.accepted_chemistry,
  city = excluded.city,
  rate_per_kwh_idr = excluded.rate_per_kwh_idr,
  logistics_base_fee_idr = excluded.logistics_base_fee_idr,
  webhook_endpoint = excluded.webhook_endpoint,
  license_note = excluded.license_note;

select
  partner_type,
  count(*) as partner_count
from public.offtaker_partners
group by partner_type
order by partner_type;

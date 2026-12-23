-- NODESPEC — Supabase / PostgreSQL Schema & Atomic Order RPC
-- Run this file once in your Supabase SQL Editor when connecting live Postgres.

create extension if not exists pgcrypto;

create table if not exists public.components (
  id text primary key,
  category text not null check (category in ('chassis', 'cpu', 'gpu', 'ram', 'psu')),
  name text not null,
  price integer not null check (price >= 0),
  stock integer not null check (stock >= 0),
  spec_tag text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  customer_name text not null,
  customer_email text not null,
  notes text,
  tier text not null check (tier in ('single', 'dual', 'rack')),
  build_quantity integer not null default 1 check (build_quantity > 0),
  total_vram_gb integer not null check (total_vram_gb >= 0),
  total_tdp_w integer not null check (total_tdp_w >= 0),
  total_price integer not null check (total_price >= 0),
  status text not null default 'confirmed' check (status in ('confirmed', 'building')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  component_id text not null references public.components(id),
  component_name text not null,
  category text not null check (category in ('chassis', 'cpu', 'gpu', 'ram', 'psu')),
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0)
);

-- Atomic stock reservation + order creation.
-- Locks each referenced component row FOR UPDATE inside a single transaction
-- so concurrent checkouts can never oversell inventory.
create or replace function public.place_order_atomic(
  p_customer_name text,
  p_customer_email text,
  p_notes text,
  p_tier text,
  p_total_price integer,
  p_total_vram_gb integer,
  p_total_tdp_w integer,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_order_id text := 'NS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_item jsonb;
  v_component_id text;
  v_qty integer;
  v_current_stock integer;
  v_build_qty integer := 1;
begin
  -- Validate & lock every component row in deterministic order to avoid deadlocks.
  for v_item in
    select value
    from jsonb_array_elements(p_items) as t(value)
    order by value->>'componentId'
  loop
    v_component_id := v_item->>'componentId';
    v_qty := (v_item->>'quantity')::integer;

    if v_qty <= 0 then
      raise exception 'INVALID_QUANTITY: quantity must be positive for %', v_component_id;
    end if;

    select stock into v_current_stock
    from public.components
    where id = v_component_id
    for update;

    if not found then
      raise exception 'COMPONENT_NOT_FOUND: %', v_component_id;
    end if;

    if v_current_stock < v_qty then
      raise exception 'INSUFFICIENT_STOCK: % has % left, requested %', v_component_id, v_current_stock, v_qty;
    end if;

    if v_item->>'category' = 'chassis' then
      v_build_qty := v_qty;
    end if;
  end loop;

  -- Decrement stock atomically.
  for v_item in select value from jsonb_array_elements(p_items) as t(value) loop
    update public.components
    set stock = stock - (v_item->>'quantity')::integer
    where id = v_item->>'componentId';
  end loop;

  insert into public.orders (
    id, customer_name, customer_email, notes, tier, build_quantity,
    total_vram_gb, total_tdp_w, total_price, status
  )
  values (
    v_order_id, p_customer_name, p_customer_email, nullif(p_notes, ''), p_tier, v_build_qty,
    p_total_vram_gb, p_total_tdp_w, p_total_price, 'confirmed'
  );

  for v_item in select value from jsonb_array_elements(p_items) as t(value) loop
    insert into public.order_items (
      order_id, component_id, component_name, category, quantity, unit_price
    )
    values (
      v_order_id,
      v_item->>'componentId',
      v_item->>'name',
      v_item->>'category',
      (v_item->>'quantity')::integer,
      (v_item->>'unitPrice')::integer
    );
  end loop;

  return jsonb_build_object(
    'order_id', v_order_id,
    'status', 'confirmed'
  );
end;
$$;

-- Seed rows matching src/lib/catalog.ts
insert into public.components (id, category, name, price, stock, spec_tag) values
  ('chassis-nano',         'chassis', 'Nano Chassis',               349, 18, '1-GPU · 320 mm'),
  ('chassis-compact-dual', 'chassis', 'Compact Dual-GPU Chassis',   499, 14, '2-GPU · 330 mm'),
  ('chassis-rack-4u',      'chassis', '4U Rackmount Chassis',      1299,  8, '4-GPU · 4U'),
  ('gpu-accel-24',         'gpu',     'AI Accelerator 24 GB',      1599, 28, '24 GB · 320 W'),
  ('gpu-accel-48',         'gpu',     'AI Accelerator 48 GB',      2499, 24, '48 GB · 350 W'),
  ('gpu-accel-96',         'gpu',     'AI Accelerator 96 GB',      5499, 10, '96 GB · 450 W'),
  ('cpu-16c',              'cpu',     '16-Core Workstation CPU',    649, 22, '16C · 170 W'),
  ('cpu-32c',              'cpu',     '32-Core Compute CPU',       1499, 14, '32C · 250 W'),
  ('cpu-64c',              'cpu',     '64-Core HPC CPU',           3299,  7, '64C · 350 W'),
  ('ram-64gb',             'ram',     '64 GB DDR5 ECC Kit',         249, 30, '64 GB · 10 W'),
  ('ram-128gb',            'ram',     '128 GB DDR5 Kit',            429, 26, '128 GB · 15 W'),
  ('ram-256gb',            'ram',     '256 GB DDR5 ECC Kit',        849, 16, '256 GB · 25 W'),
  ('ram-512gb',            'ram',     '512 GB DDR5 ECC Kit',       1699,  9, '512 GB · 40 W'),
  ('psu-850w',             'psu',     '850 W SFX PSU',              179, 24, '850 W · SFX'),
  ('psu-1300w',            'psu',     '1300 W PSU',                 219, 20, '1300 W · Ti'),
  ('psu-1600w',            'psu',     '1600 W Digital PSU',         349, 12, '1600 W · Ti'),
  ('psu-2400w',            'psu',     '2400 W Redundant PSU',       499,  9, '2400 W · CRPS')
on conflict (id) do nothing;

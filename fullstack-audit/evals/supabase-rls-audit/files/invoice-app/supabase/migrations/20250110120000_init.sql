-- Invoicely: initial schema

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  company text,
  role text not null default 'member',
  created_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id),
  name text not null,
  email text
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id),
  client_id uuid references public.clients (id),
  amount_cents integer not null,
  status text not null default 'draft',
  bank_account text,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id),
  recipient_id uuid not null references auth.users (id),
  body text not null,
  created_at timestamptz not null default now()
);

-- Row level security
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.messages enable row level security;

create policy "Profiles are readable by their owner"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id);

create policy "Owners manage their clients"
  on public.clients for all
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Admins can read all clients"
  on public.clients for select
  to authenticated
  using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

create policy "Messages are readable"
  on public.messages for select
  using (true);

create policy "Users send messages as themselves"
  on public.messages for insert
  to authenticated
  with check ((select auth.uid()) = sender_id);

-- Reporting
create view public.invoice_totals as
  select owner_id, status, count(*) as invoice_count, sum(amount_cents) as total_cents
  from public.invoices
  group by owner_id, status;

create or replace function public.mark_invoice_paid(invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.invoices set status = 'paid' where id = invoice_id;
end;
$$;

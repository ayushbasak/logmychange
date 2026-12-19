-- LogMyChange Zero-Knowledge Schema for Supabase (Postgres)
-- Run this in your Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. User Vault (stores wrapped Master Key & user preferences)
create table if not exists public.user_vault (
  user_id uuid primary key references auth.users(id) on delete cascade,
  salt text not null,
  wrapped_master_key_pw text not null,
  wrapped_master_key_recovery text not null,
  currency text not null default 'INR',
  split_people text[] not null default '{"Me"}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_vault enable row level security;
create policy "Users can manage own vault"
  on public.user_vault for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Categories & Subcategories (parent_id null = top-level category)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  parent_id uuid references public.categories(id) on delete cascade,
  color text not null default '#334155',
  description text not null default '',
  monthly_budget numeric,
  created_at timestamptz not null default now()
);

create index if not exists idx_categories_user on public.categories(user_id);
alter table public.categories enable row level security;
create policy "Users can manage own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Tags
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#475569',
  created_at timestamptz not null default now()
);

create index if not exists idx_tags_user on public.tags(user_id);
alter table public.tags enable row level security;
create policy "Users can manage own tags"
  on public.tags for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Expenses (monetary values & notes are E2EE in encrypted_payload)
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.categories(id) on delete set null,
  tag_ids uuid[] not null default '{}',
  split_done text not null default 'NONE' check (split_done in ('NONE', 'PENDING', 'TRUE', 'SKIP')),
  split_count integer not null default 1,
  encrypted_payload text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_expenses_user_date on public.expenses(user_id, date desc);
alter table public.expenses enable row level security;
create policy "Users can manage own expenses"
  on public.expenses for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Incomes (E2EE in encrypted_payload)
create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  encrypted_payload text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_incomes_user_date on public.incomes(user_id, date desc);
alter table public.incomes enable row level security;
create policy "Users can manage own incomes"
  on public.incomes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Investments (E2EE in encrypted_payload)
create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  asset_type text not null check (asset_type in ('MF', 'SIP', 'STOCK', 'FD', 'OTHER')),
  action text not null check (action in ('BUY', 'SELL', 'DIVIDEND')),
  encrypted_payload text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_investments_user_date on public.investments(user_id, date desc);
alter table public.investments enable row level security;
create policy "Users can manage own investments"
  on public.investments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Self-service account deletion (only the authenticated user can delete their own account)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- ============================================================================
-- Finance Journal — Declarative Master Schema
-- ============================================================================
-- Consolidated, clean CREATE-only schema representing the final database state.
--
-- Usage:
--   - Fresh database / staging setup: run this file once in Supabase SQL Editor.
--   - Existing production database: keep using incremental migrations in
--     supabase/migrations/ so Supabase's schema_migrations history stays intact.
-- ============================================================================

-- ============================================================================
-- 1. TABLES & CONSTRAINTS
-- ============================================================================

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  archived_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'cash'
    constraint wallets_type_check check (type in ('cash', 'bank', 'receivable')),
  is_rollover_enabled boolean not null default true,
  admin_fee_amount numeric not null default 0
    constraint wallets_admin_fee_amount_check check (admin_fee_amount >= 0 and admin_fee_amount <> 'NaN'::numeric),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0 and length(name) <= 100),
  type text not null check (type in ('income', 'expense')),
  amount numeric not null check (amount > 0),
  category_id uuid null references public.categories(id) on delete set null,
  wallet_id uuid not null references public.wallets(id) on delete restrict,
  note text null check (note is null or length(note) <= 140),
  frequency text not null default 'monthly' check (frequency in ('monthly', 'weekly')),
  day_of_month smallint null check (day_of_month is null or (day_of_month >= 1 and day_of_month <= 31)),
  next_due_date date not null,
  last_applied_at timestamptz null,
  auto_apply boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wallet_id uuid references public.wallets(id) on delete restrict,
  destination_wallet_id uuid references public.wallets(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income', 'expense', 'transfer', 'adjustment')),
  amount numeric not null
    constraint transactions_amount_positive_unless_adjustment check (
      (type = 'adjustment' and amount <> 0)
      or (type <> 'adjustment' and amount > 0)
    ),
  note text,
  system_key text,
  recurring_id uuid null references public.recurring_transactions(id) on delete set null,
  recurring_cycle_date date null,
  transaction_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month)
);

create table if not exists public.quick_add_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  category_id uuid null references public.categories(id) on delete set null,
  amount numeric null check (amount is null or amount > 0),
  note text null,
  icon text null,
  color text null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  use_count integer not null default 0,
  last_used_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.receivables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  receivable_wallet_id uuid not null references public.wallets(id) on delete restrict,
  counterparty_name text not null check (length(trim(counterparty_name)) > 0 and length(counterparty_name) <= 100),
  amount numeric not null check (amount > 0),
  paid_amount numeric not null default 0 check (paid_amount >= 0 and paid_amount <= amount),
  status text not null default 'open' check (status in ('open', 'settled')),
  due_date date null,
  note text null check (note is null or length(note) <= 140),
  created_transaction_id uuid null references public.transactions(id) on delete set null,
  settled_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_categories_user on public.categories(user_id);
create index if not exists categories_user_archived_idx on public.categories(user_id, archived_at);
create index if not exists categories_type_archived_idx on public.categories(type, archived_at);

create index if not exists idx_wallets_user on public.wallets(user_id);

create index if not exists idx_recurring_user_due
  on public.recurring_transactions (user_id, is_active, next_due_date asc);
create index if not exists idx_recurring_auto_due
  on public.recurring_transactions (is_active, auto_apply, next_due_date asc)
  where is_active = true and auto_apply = true;

create index if not exists idx_transactions_user_date on public.transactions(user_id, transaction_date);
create index if not exists idx_transactions_wallet on public.transactions(wallet_id);
create index if not exists idx_transactions_dest_wallet on public.transactions(destination_wallet_id);
create index if not exists idx_transactions_category on public.transactions(category_id);
create unique index if not exists transactions_user_system_key_unique
  on public.transactions (user_id, system_key)
  where system_key is not null;
create unique index if not exists idx_transactions_recurring_cycle
  on public.transactions (recurring_id, recurring_cycle_date)
  where recurring_id is not null and recurring_cycle_date is not null;

create index if not exists idx_budgets_user_month on public.budgets(user_id, month);

create index if not exists quick_add_templates_user_id_idx on public.quick_add_templates(user_id);
create index if not exists quick_add_templates_user_active_idx on public.quick_add_templates(user_id, is_active);
create index if not exists quick_add_templates_user_sort_idx on public.quick_add_templates(user_id, sort_order);
create index if not exists quick_add_templates_user_use_count_idx on public.quick_add_templates(user_id, use_count desc);
create index if not exists quick_add_templates_user_last_used_idx on public.quick_add_templates(user_id, last_used_at desc);

create index if not exists idx_receivables_user_status
  on public.receivables (user_id, status, created_at desc);
create index if not exists idx_receivables_wallet
  on public.receivables (receivable_wallet_id);

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.categories enable row level security;
drop policy if exists "Users can view own or default categories" on public.categories;
create policy "Users can view own or default categories"
  on public.categories for select to authenticated
  using (user_id = auth.uid() or user_id is null);
drop policy if exists "Users can insert own categories" on public.categories;
create policy "Users can insert own categories"
  on public.categories for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "Users can update own categories" on public.categories;
create policy "Users can update own categories"
  on public.categories for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
drop policy if exists "Users can delete own categories" on public.categories;
create policy "Users can delete own categories"
  on public.categories for delete to authenticated
  using (user_id = auth.uid());

alter table public.wallets enable row level security;
drop policy if exists "Users can view their own wallets" on public.wallets;
create policy "Users can view their own wallets"
  on public.wallets for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "Users can insert their own wallets" on public.wallets;
create policy "Users can insert their own wallets"
  on public.wallets for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Users can update their own wallets" on public.wallets;
create policy "Users can update their own wallets"
  on public.wallets for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own wallets" on public.wallets;
create policy "Users can delete their own wallets"
  on public.wallets for delete to authenticated
  using (auth.uid() = user_id);

alter table public.transactions enable row level security;
drop policy if exists "Users can view own transactions" on public.transactions;
create policy "Users can view own transactions"
  on public.transactions for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Users can insert own transactions" on public.transactions;
create policy "Users can insert own transactions"
  on public.transactions for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "Users can update own transactions" on public.transactions;
create policy "Users can update own transactions"
  on public.transactions for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
drop policy if exists "Users can delete own transactions" on public.transactions;
create policy "Users can delete own transactions"
  on public.transactions for delete to authenticated
  using (user_id = auth.uid());

alter table public.budgets enable row level security;
drop policy if exists "budgets_select_own" on public.budgets;
create policy "budgets_select_own"
  on public.budgets for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "budgets_insert_own" on public.budgets;
create policy "budgets_insert_own"
  on public.budgets for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "budgets_update_own" on public.budgets;
create policy "budgets_update_own"
  on public.budgets for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "budgets_delete_own" on public.budgets;
create policy "budgets_delete_own"
  on public.budgets for delete to authenticated
  using (auth.uid() = user_id);

alter table public.quick_add_templates enable row level security;
drop policy if exists "quick_add_templates_select_own" on public.quick_add_templates;
create policy "quick_add_templates_select_own"
  on public.quick_add_templates for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "quick_add_templates_insert_own" on public.quick_add_templates;
create policy "quick_add_templates_insert_own"
  on public.quick_add_templates for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "quick_add_templates_update_own" on public.quick_add_templates;
create policy "quick_add_templates_update_own"
  on public.quick_add_templates for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "quick_add_templates_delete_own" on public.quick_add_templates;
create policy "quick_add_templates_delete_own"
  on public.quick_add_templates for delete to authenticated
  using (auth.uid() = user_id);

alter table public.receivables enable row level security;
drop policy if exists "receivables_select_own" on public.receivables;
create policy "receivables_select_own"
  on public.receivables for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "receivables_insert_own" on public.receivables;
create policy "receivables_insert_own"
  on public.receivables for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "receivables_update_own" on public.receivables;
create policy "receivables_update_own"
  on public.receivables for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "receivables_delete_own" on public.receivables;
create policy "receivables_delete_own"
  on public.receivables for delete to authenticated
  using (auth.uid() = user_id);

alter table public.recurring_transactions enable row level security;
drop policy if exists "recurring_select_own" on public.recurring_transactions;
create policy "recurring_select_own"
  on public.recurring_transactions for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "recurring_insert_own" on public.recurring_transactions;
create policy "recurring_insert_own"
  on public.recurring_transactions for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "recurring_update_own" on public.recurring_transactions;
create policy "recurring_update_own"
  on public.recurring_transactions for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "recurring_delete_own" on public.recurring_transactions;
create policy "recurring_delete_own"
  on public.recurring_transactions for delete to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. TRIGGER FUNCTIONS & TRIGGERS
-- ============================================================================

create or replace function public.set_categories_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
  before update on public.categories for each row
  execute function public.set_categories_updated_at();

create or replace function public.set_wallets_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
  before update on public.wallets for each row
  execute function public.set_wallets_updated_at();

create or replace function public.set_transactions_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions for each row
  execute function public.set_transactions_updated_at();

create or replace function public.set_budgets_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists budgets_set_updated_at on public.budgets;
create trigger budgets_set_updated_at
  before update on public.budgets for each row
  execute function public.set_budgets_updated_at();

create or replace function public.set_quick_add_templates_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists quick_add_templates_set_updated_at on public.quick_add_templates;
create trigger quick_add_templates_set_updated_at
  before update on public.quick_add_templates for each row
  execute function public.set_quick_add_templates_updated_at();

create or replace function public.set_receivables_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists receivables_set_updated_at on public.receivables;
create trigger receivables_set_updated_at
  before update on public.receivables for each row
  execute function public.set_receivables_updated_at();

create or replace function public.set_recurring_transactions_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recurring_transactions_set_updated_at on public.recurring_transactions;
create trigger recurring_transactions_set_updated_at
  before update on public.recurring_transactions for each row
  execute function public.set_recurring_transactions_updated_at();

create or replace function public.protect_transaction_system_key()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if current_user <> 'postgres' then
    if tg_op = 'INSERT' and new.system_key is not null then
      raise exception 'system_key is reserved for internal rollover processing.';
    end if;

    if tg_op = 'UPDATE' and old.system_key is not null then
      if new.user_id is distinct from old.user_id
        or new.type is distinct from old.type
        or new.amount is distinct from old.amount
        or new.wallet_id is distinct from old.wallet_id
        or new.destination_wallet_id is distinct from old.destination_wallet_id
        or new.category_id is distinct from old.category_id
        or new.note is distinct from old.note
        or new.transaction_date is distinct from old.transaction_date
        or new.system_key is distinct from old.system_key
      then
        raise exception 'System-generated transactions cannot be edited by users.';
      end if;
    elsif tg_op = 'UPDATE' and new.system_key is distinct from old.system_key then
      raise exception 'system_key is reserved for internal rollover processing.';
    end if;

    if tg_op = 'DELETE' and old.system_key is not null then
      raise exception 'System-generated transactions cannot be deleted by users.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists transactions_protect_system_key on public.transactions;
create trigger transactions_protect_system_key
  before insert or update or delete on public.transactions for each row
  execute function public.protect_transaction_system_key();

create or replace function public.enforce_transaction_related_ownership()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_wallet_user_id uuid;
  v_category_user_id uuid;
  v_category_type text;
  v_category_archived_at timestamptz;
  v_category_reference_changed boolean;
begin
  if new.wallet_id is null then
    raise exception 'A transaction must reference one of your own wallets.';
  end if;

  select w.user_id into v_wallet_user_id
  from public.wallets w
  where w.id = new.wallet_id;

  if not found or v_wallet_user_id is distinct from new.user_id then
    raise exception 'The source wallet must belong to the transaction owner.';
  end if;

  if new.type = 'transfer' then
    if new.destination_wallet_id is null or new.destination_wallet_id = new.wallet_id then
      raise exception 'A transfer requires two different wallets.';
    end if;

    select w.user_id into v_wallet_user_id
    from public.wallets w
    where w.id = new.destination_wallet_id;

    if not found or v_wallet_user_id is distinct from new.user_id then
      raise exception 'The destination wallet must belong to the transaction owner.';
    end if;
  elsif new.destination_wallet_id is not null then
    raise exception 'Only transfers may reference a destination wallet.';
  end if;

  if new.type in ('income', 'expense') then
    if new.category_id is not null then
      select c.user_id, c.type, c.archived_at
      into v_category_user_id, v_category_type, v_category_archived_at
      from public.categories c
      where c.id = new.category_id;

      if not found then
        raise exception 'The category does not exist or is not visible to this user.';
      end if;

      if v_category_user_id is not null and v_category_user_id is distinct from new.user_id then
        raise exception 'The category must belong to the transaction owner or be a shared default.';
      end if;

      if v_category_type is distinct from new.type then
        raise exception 'The category type must match the transaction type.';
      end if;

      if tg_op = 'INSERT' then
        v_category_reference_changed := true;
      else
        v_category_reference_changed := new.category_id is distinct from old.category_id;
      end if;

      if v_category_archived_at is not null and v_category_reference_changed then
        raise exception 'Archived categories cannot be assigned to new transactions.';
      end if;
    end if;
  elsif new.category_id is not null then
    raise exception 'Transfers and balance adjustments cannot reference a category.';
  end if;

  return new;
end;
$$;

drop trigger if exists transactions_enforce_related_ownership on public.transactions;
create trigger transactions_enforce_related_ownership
  before insert or update on public.transactions for each row
  execute function public.enforce_transaction_related_ownership();

create or replace function public.enforce_budget_category_ownership()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_category_user_id uuid;
  v_category_type text;
  v_category_archived_at timestamptz;
  v_category_reference_changed boolean;
begin
  select c.user_id, c.type, c.archived_at
  into v_category_user_id, v_category_type, v_category_archived_at
  from public.categories c
  where c.id = new.category_id;

  if not found then
    raise exception 'The budget category does not exist or is not visible to this user.';
  end if;

  if v_category_user_id is not null and v_category_user_id is distinct from new.user_id then
    raise exception 'A budget category must belong to the budget owner or be a shared default.';
  end if;

  if v_category_type is distinct from 'expense' then
    raise exception 'Budgets may only reference expense categories.';
  end if;

  if tg_op = 'INSERT' then
    v_category_reference_changed := true;
  else
    v_category_reference_changed := new.category_id is distinct from old.category_id;
  end if;

  if v_category_archived_at is not null and v_category_reference_changed then
    raise exception 'Archived categories cannot be assigned to budgets.';
  end if;

  return new;
end;
$$;

drop trigger if exists budgets_enforce_category_ownership on public.budgets;
create trigger budgets_enforce_category_ownership
  before insert or update on public.budgets for each row
  execute function public.enforce_budget_category_ownership();

create or replace function public.enforce_template_category_ownership()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_category_user_id uuid;
  v_category_type text;
  v_category_archived_at timestamptz;
  v_category_reference_changed boolean;
begin
  if new.category_id is null then
    return new;
  end if;

  select c.user_id, c.type, c.archived_at
  into v_category_user_id, v_category_type, v_category_archived_at
  from public.categories c
  where c.id = new.category_id;

  if not found then
    raise exception 'The template category does not exist or is not visible to this user.';
  end if;

  if v_category_user_id is not null and v_category_user_id is distinct from new.user_id then
    raise exception 'A template category must belong to the template owner or be a shared default.';
  end if;

  if v_category_type is distinct from new.type then
    raise exception 'The category type must match the template type.';
  end if;

  if tg_op = 'INSERT' then
    v_category_reference_changed := true;
  else
    v_category_reference_changed := new.category_id is distinct from old.category_id;
  end if;

  if v_category_archived_at is not null and v_category_reference_changed then
    raise exception 'Archived categories cannot be assigned to quick-add templates.';
  end if;

  return new;
end;
$$;

drop trigger if exists quick_add_templates_enforce_category_ownership on public.quick_add_templates;
create trigger quick_add_templates_enforce_category_ownership
  before insert or update on public.quick_add_templates for each row
  execute function public.enforce_template_category_ownership();

create or replace function public.prevent_referenced_category_type_change()
returns trigger language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if new.type is distinct from old.type then
    if exists (select 1 from public.transactions t where t.category_id = old.id) then
      raise exception 'A category type cannot change while transactions reference it.';
    end if;
    if exists (select 1 from public.budgets b where b.category_id = old.id) then
      raise exception 'A category type cannot change while budgets reference it.';
    end if;
    if exists (select 1 from public.quick_add_templates t where t.category_id = old.id) then
      raise exception 'A category type cannot change while quick-add templates reference it.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists categories_prevent_referenced_type_change on public.categories;
create trigger categories_prevent_referenced_type_change
  before update of type on public.categories for each row
  execute function public.prevent_referenced_category_type_change();

create or replace function public.handle_new_user_setup()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  default_wallet_id uuid;
begin
  insert into public.wallets (user_id, name, type, is_rollover_enabled, admin_fee_amount)
  values (new.id, 'Dompet Utama (Cash)', 'cash', true, 0)
  returning id into default_wallet_id;

  insert into public.categories (user_id, name, type) values
    (new.id, 'Gaji', 'income'),
    (new.id, 'Bonus', 'income'),
    (new.id, 'Investasi', 'income'),
    (new.id, 'Lain-lain', 'income'),
    (new.id, 'Makanan & Minuman', 'expense'),
    (new.id, 'Transportasi', 'expense'),
    (new.id, 'Tagihan & Langganan', 'expense'),
    (new.id, 'Belanja', 'expense'),
    (new.id, 'Kesehatan', 'expense'),
    (new.id, 'Defisit / Lain-lain', 'expense');

  return new;
end;
$$;

revoke execute on function public.handle_new_user_setup() from public, anon, authenticated, service_role;

drop trigger if exists on_auth_user_created_setup on auth.users;
create trigger on_auth_user_created_setup
  after insert on auth.users for each row
  execute function public.handle_new_user_setup();

-- ============================================================================
-- 5. APPLICATION RPC FUNCTIONS
-- ============================================================================

create or replace function public.get_wallet_balances(
  p_user_id uuid,
  p_before_date date default null
)
returns table (wallet_id uuid, balance numeric)
language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if p_user_id is null or auth.uid() is distinct from p_user_id then
    raise exception 'Not authorized to read wallet balances for this user' using errcode = '42501';
  end if;

  return query
  with non_rollover_tx as (
    select t.type, t.amount, t.wallet_id, t.destination_wallet_id
    from public.transactions t
    where t.user_id = p_user_id
      and (p_before_date is null or t.transaction_date < p_before_date)
      and coalesce(t.system_key, '') not like 'rollover:%'
      and coalesce(t.note, '') not like '%(Rollover)%'
  ),
  deltas as (
    select
      tx.wallet_id as w_id,
      case
        when tx.type = 'income' then tx.amount
        when tx.type = 'expense' then -tx.amount
        when tx.type = 'adjustment' then tx.amount
        when tx.type = 'transfer' then -tx.amount
        else 0
      end as delta
    from non_rollover_tx tx
    where tx.wallet_id is not null

    union all

    select tx.destination_wallet_id as w_id, tx.amount as delta
    from non_rollover_tx tx
    where tx.type = 'transfer' and tx.destination_wallet_id is not null
  )
  select w.id as wallet_id, coalesce(sum(d.delta), 0)::numeric as balance
  from public.wallets w
  left join deltas d on d.w_id = w.id
  where w.user_id = p_user_id
  group by w.id;
end;
$$;

revoke all on function public.get_wallet_balances(uuid, date) from public, anon;
grant execute on function public.get_wallet_balances(uuid, date) to authenticated, service_role;

create or replace function public.get_monthly_wallet_balances(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
returns table (wallet_id uuid, balance numeric)
language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if p_user_id is null or auth.uid() is distinct from p_user_id then
    raise exception 'Not authorized to read wallet balances for this user' using errcode = '42501';
  end if;

  return query
  with month_tx as (
    select t.type, t.amount, t.wallet_id, t.destination_wallet_id
    from public.transactions t
    where t.user_id = p_user_id
      and t.transaction_date >= p_start_date
      and t.transaction_date < p_end_date
  ),
  deltas as (
    select
      tx.wallet_id as w_id,
      case
        when tx.type = 'income' then tx.amount
        when tx.type = 'expense' then -tx.amount
        when tx.type = 'adjustment' then tx.amount
        when tx.type = 'transfer' then -tx.amount
        else 0
      end as delta
    from month_tx tx
    where tx.wallet_id is not null

    union all

    select tx.destination_wallet_id as w_id, tx.amount as delta
    from month_tx tx
    where tx.type = 'transfer' and tx.destination_wallet_id is not null
  )
  select w.id as wallet_id, coalesce(sum(d.delta), 0)::numeric as balance
  from public.wallets w
  left join deltas d on d.w_id = w.id
  where w.user_id = p_user_id
  group by w.id;
end;
$$;

revoke all on function public.get_monthly_wallet_balances(uuid, date, date) from public, anon;
grant execute on function public.get_monthly_wallet_balances(uuid, date, date) to authenticated, service_role;

create or replace function public.merge_user_category(
  p_source_id uuid,
  p_target_id uuid
)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_source record;
  v_target record;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_source_id is null or p_target_id is null then
    raise exception 'Sumber dan tujuan merge wajib dipilih.';
  end if;
  if p_source_id = p_target_id then
    raise exception 'Kategori sumber dan tujuan tidak boleh sama.';
  end if;

  select c.id, c.type, c.user_id into v_source
  from public.categories c
  where c.id = p_source_id and c.user_id = v_user_id;
  if not found then
    raise exception 'Kategori tidak ditemukan atau bukan milik kamu.';
  end if;

  select c.id, c.type, c.archived_at into v_target
  from public.categories c
  where c.id = p_target_id and (c.user_id = v_user_id or c.user_id is null);
  if not found then
    raise exception 'Kategori tujuan tidak valid.';
  end if;
  if v_target.archived_at is not null then
    raise exception 'Kategori tujuan masih diarsipkan. Aktifkan dulu sebelum merge.';
  end if;
  if v_target.type is distinct from v_source.type then
    raise exception 'Merge hanya boleh antar kategori dengan tipe yang sama.';
  end if;

  update public.budgets target_b
  set amount = target_b.amount + source_b.amount
  from public.budgets source_b
  where target_b.user_id = v_user_id
    and source_b.user_id = v_user_id
    and target_b.category_id = p_target_id
    and source_b.category_id = p_source_id
    and target_b.month = source_b.month;

  delete from public.budgets source_b
  where source_b.user_id = v_user_id
    and source_b.category_id = p_source_id
    and exists (
      select 1 from public.budgets target_b
      where target_b.user_id = v_user_id
        and target_b.category_id = p_target_id
        and target_b.month = source_b.month
    );

  update public.budgets set category_id = p_target_id
  where user_id = v_user_id and category_id = p_source_id;
  update public.transactions set category_id = p_target_id
  where user_id = v_user_id and category_id = p_source_id;
  update public.quick_add_templates set category_id = p_target_id
  where user_id = v_user_id and category_id = p_source_id;
  update public.categories set archived_at = now()
  where id = p_source_id and user_id = v_user_id;
end;
$$;

revoke all on function public.merge_user_category(uuid, uuid) from public, anon;
grant execute on function public.merge_user_category(uuid, uuid) to authenticated, service_role;

create or replace function public.compute_next_recurring_due_date(
  p_current_due date,
  p_frequency text,
  p_day_of_month smallint
)
returns date language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v_next_month_first date;
  v_next_month_last_day int;
  v_target_day int;
begin
  if p_frequency = 'weekly' then
    return p_current_due + 7;
  end if;

  v_next_month_first := (date_trunc('month', p_current_due)::date + interval '1 month')::date;
  v_next_month_last_day := extract(day from (v_next_month_first + interval '1 month - 1 day')::date)::int;
  v_target_day := least(
    coalesce(p_day_of_month::int, extract(day from p_current_due)::int),
    v_next_month_last_day
  );

  return make_date(
    extract(year from v_next_month_first)::int,
    extract(month from v_next_month_first)::int,
    v_target_day
  );
end;
$$;

create or replace function public.recalculate_monthly_rollovers(p_user_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_current_date date;
  v_current_month_start date;
  v_current_month text;
  v_previous_month_start date;
  v_previous_month_end date;
  v_created_before timestamptz;
  v_income_category_id uuid;
  v_expense_category_id uuid;
  v_wallet record;
  v_balance numeric;
  v_expected_type text;
  v_expected_amount numeric;
  v_expected_note text;
  v_expected_category_id uuid;
  v_system_key text;
  v_existing_count bigint;
begin
  if p_user_id is null or (
    auth.uid() is distinct from p_user_id
    and not (auth.uid() is null and current_user in ('postgres', 'supabase_admin'))
  ) then
    raise exception 'Not authorized to recalculate rollovers for this user' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 918273));

  v_current_date := timezone('Asia/Jakarta', now())::date;
  v_current_month_start := date_trunc('month', v_current_date)::date;
  v_current_month := to_char(v_current_month_start, 'YYYY-MM');
  v_previous_month_start := (v_current_month_start - interval '1 month')::date;
  v_previous_month_end := v_current_month_start - 1;
  v_created_before := v_current_month_start::timestamp at time zone 'Asia/Jakarta';

  select c.id into v_income_category_id
  from public.categories c
  where (c.user_id = p_user_id or c.user_id is null)
    and c.type = 'income' and c.archived_at is null and lower(c.name) = 'bonus'
  order by (c.user_id is null) limit 1;

  select c.id into v_expense_category_id
  from public.categories c
  where (c.user_id = p_user_id or c.user_id is null)
    and c.type = 'expense' and c.archived_at is null and lower(c.name) like '%defisit%'
  order by (c.user_id is null) limit 1;

  for v_wallet in
    select w.id, w.created_at from public.wallets w
    where w.user_id = p_user_id and w.created_at < v_created_before
  loop
    v_system_key := 'rollover:' || v_current_month || ':' || v_wallet.id::text;

    select count(*) into v_existing_count
    from public.transactions t
    where t.user_id = p_user_id
      and t.wallet_id = v_wallet.id
      and t.transaction_date = v_current_month_start
      and t.type in ('income', 'expense')
      and t.note in ('Sisa uang bulan kemarin (Rollover)', 'Defisit uang bulan kemarin (Rollover)');

    if v_existing_count > 1 then
      raise exception 'Multiple rollover rows found for wallet % in %. Reconcile the rows manually before recalculating.',
        v_wallet.id, v_current_month;
    end if;

    update public.transactions t
    set system_key = v_system_key
    where t.user_id = p_user_id
      and t.wallet_id = v_wallet.id
      and t.transaction_date = v_current_month_start
      and t.type in ('income', 'expense')
      and t.note in ('Sisa uang bulan kemarin (Rollover)', 'Defisit uang bulan kemarin (Rollover)')
      and t.system_key is null;

    select coalesce(sum(
      case
        when t.type = 'transfer' and t.wallet_id = v_wallet.id then -t.amount
        when t.type = 'transfer' and t.destination_wallet_id = v_wallet.id then t.amount
        when t.wallet_id = v_wallet.id and t.type = 'income' then t.amount
        when t.wallet_id = v_wallet.id and t.type = 'expense' then -t.amount
        when t.wallet_id = v_wallet.id and t.type = 'adjustment' then t.amount
        else 0
      end
    ), 0)
    into v_balance
    from public.transactions t
    where t.user_id = p_user_id
      and t.transaction_date >= v_previous_month_start
      and t.transaction_date <= v_previous_month_end
      and (t.wallet_id = v_wallet.id or (t.type = 'transfer' and t.destination_wallet_id = v_wallet.id));

    if v_balance = 0 then
      delete from public.transactions t where t.user_id = p_user_id and t.system_key = v_system_key;
      continue;
    end if;

    v_expected_type := case when v_balance > 0 then 'income' else 'expense' end;
    v_expected_amount := abs(v_balance);
    v_expected_note := case when v_balance > 0 then 'Sisa uang bulan kemarin (Rollover)' else 'Defisit uang bulan kemarin (Rollover)' end;
    v_expected_category_id := case when v_balance > 0 then v_income_category_id else v_expense_category_id end;

    insert into public.transactions (
      user_id, type, amount, wallet_id, destination_wallet_id, note,
      transaction_date, category_id, system_key
    )
    values (
      p_user_id, v_expected_type, v_expected_amount, v_wallet.id, null,
      v_expected_note, v_current_month_start, v_expected_category_id, v_system_key
    )
    on conflict (user_id, system_key) where system_key is not null
    do update set
      type = excluded.type,
      amount = excluded.amount,
      wallet_id = excluded.wallet_id,
      destination_wallet_id = null,
      note = excluded.note,
      transaction_date = excluded.transaction_date,
      category_id = excluded.category_id;
  end loop;
end;
$$;

revoke all on function public.recalculate_monthly_rollovers(uuid) from public, anon;
grant execute on function public.recalculate_monthly_rollovers(uuid) to authenticated, service_role;

create or replace function public.create_receivable_with_transfer(
  p_receivable_wallet_id uuid,
  p_counterparty_name text,
  p_amount numeric,
  p_due_date date default null,
  p_note text default null,
  p_source_wallet_id uuid default null,
  p_transaction_date date default current_date
)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_clean_name text := left(trim(coalesce(p_counterparty_name, '')), 100);
  v_clean_note text := nullif(left(trim(coalesce(p_note, '')), 140), '');
  v_rec_wallet record;
  v_src_wallet record;
  v_tx_id uuid := null;
  v_receivable_id uuid;
  v_tx_note text;
begin
  if v_user_id is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if length(v_clean_name) = 0 then raise exception 'Nama peminjam atau pihak wajib diisi.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal piutang harus lebih dari 0.'; end if;

  select w.id, w.type into v_rec_wallet
  from public.wallets w where w.id = p_receivable_wallet_id and w.user_id = v_user_id;
  if not found then raise exception 'Dompet saldo tertahan tidak ditemukan.'; end if;
  if v_rec_wallet.type <> 'receivable' then raise exception 'Dompet penampung piutang harus bertipe Saldo Tertahan / Piutang.'; end if;

  if p_source_wallet_id is not null then
    if p_source_wallet_id = p_receivable_wallet_id then
      raise exception 'Dompet sumber tidak boleh sama dengan dompet saldo tertahan.';
    end if;
    select w.id into v_src_wallet from public.wallets w where w.id = p_source_wallet_id and w.user_id = v_user_id;
    if not found then raise exception 'Dompet sumber tidak valid.'; end if;

    v_tx_note := left('Piutang: ' || v_clean_name || case when v_clean_note is not null then ' — ' || v_clean_note else '' end, 140);
    insert into public.transactions (
      user_id, type, amount, wallet_id, destination_wallet_id, category_id, note, transaction_date
    ) values (
      v_user_id, 'transfer', p_amount, p_source_wallet_id, p_receivable_wallet_id, null, v_tx_note, coalesce(p_transaction_date, current_date)
    ) returning id into v_tx_id;
  end if;

  insert into public.receivables (
    user_id, receivable_wallet_id, counterparty_name, amount, paid_amount, status, due_date, note, created_transaction_id
  ) values (
    v_user_id, p_receivable_wallet_id, v_clean_name, p_amount, 0, 'open', p_due_date, v_clean_note, v_tx_id
  ) returning id into v_receivable_id;

  return v_receivable_id;
end;
$$;

revoke all on function public.create_receivable_with_transfer(uuid, text, numeric, date, text, uuid, date) from public, anon;
grant execute on function public.create_receivable_with_transfer(uuid, text, numeric, date, text, uuid, date) to authenticated, service_role;

create or replace function public.settle_receivable(
  p_receivable_id uuid,
  p_destination_wallet_id uuid,
  p_pay_amount numeric,
  p_transaction_date date default current_date
)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_rec record;
  v_dest_wallet record;
  v_remaining numeric;
  v_new_paid numeric;
  v_is_full boolean;
  v_tx_note text;
  v_tx_id uuid;
begin
  if v_user_id is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if p_pay_amount is null or p_pay_amount <= 0 then raise exception 'Nominal pelunasan harus lebih dari 0.'; end if;

  select * into v_rec from public.receivables r
  where r.id = p_receivable_id and r.user_id = v_user_id for update;
  if not found then raise exception 'Item piutang tidak ditemukan.'; end if;
  if v_rec.status <> 'open' then raise exception 'Piutang ini sudah berstatus lunas.'; end if;

  v_remaining := v_rec.amount - v_rec.paid_amount;
  if p_pay_amount > v_remaining then raise exception 'Nominal pelunasan melebihi sisa piutang.'; end if;
  if p_destination_wallet_id is null or p_destination_wallet_id = v_rec.receivable_wallet_id then
    raise exception 'Dompet tujuan pengembalian tidak valid.';
  end if;

  select w.id into v_dest_wallet from public.wallets w
  where w.id = p_destination_wallet_id and w.user_id = v_user_id;
  if not found then raise exception 'Dompet tujuan tidak ditemukan.'; end if;

  v_new_paid := v_rec.paid_amount + p_pay_amount;
  v_is_full := v_new_paid >= v_rec.amount;
  v_tx_note := left((case when v_is_full then 'Pelunasan piutang: ' else 'Cicilan piutang: ' end) || v_rec.counterparty_name, 140);

  insert into public.transactions (
    user_id, type, amount, wallet_id, destination_wallet_id, category_id, note, transaction_date
  ) values (
    v_user_id, 'transfer', p_pay_amount, v_rec.receivable_wallet_id, p_destination_wallet_id, null, v_tx_note, coalesce(p_transaction_date, current_date)
  ) returning id into v_tx_id;

  update public.receivables
  set
    paid_amount = v_new_paid,
    status = case when v_is_full then 'settled' else 'open' end,
    settled_at = case when v_is_full then now() else settled_at end
  where id = v_rec.id and user_id = v_user_id;

  return v_tx_id;
end;
$$;

revoke all on function public.settle_receivable(uuid, uuid, numeric, date) from public, anon;
grant execute on function public.settle_receivable(uuid, uuid, numeric, date) to authenticated, service_role;

create or replace function public.apply_recurring_transaction(
  p_recurring_id uuid,
  p_transaction_date date default current_date
)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_rec record;
  v_valid_category_id uuid := null;
  v_tx_note text;
  v_tx_id uuid;
  v_next_due date;
begin
  if v_user_id is null then raise exception 'Not authenticated' using errcode = '42501'; end if;

  select * into v_rec from public.recurring_transactions r
  where r.id = p_recurring_id and r.user_id = v_user_id for update;
  if not found then raise exception 'Jadwal transaksi rutin tidak ditemukan.'; end if;
  if not v_rec.is_active then raise exception 'Jadwal transaksi rutin sedang nonaktif.'; end if;

  if v_rec.category_id is not null then
    select c.id into v_valid_category_id from public.categories c
    where c.id = v_rec.category_id and (c.user_id = v_user_id or c.user_id is null)
      and c.type = v_rec.type and c.archived_at is null;
  end if;

  v_tx_note := left(coalesce(nullif(trim(coalesce(v_rec.note, '')), ''), v_rec.name), 140);

  insert into public.transactions (
    user_id, type, amount, category_id, wallet_id, destination_wallet_id, note,
    transaction_date, recurring_id, recurring_cycle_date
  ) values (
    v_user_id, v_rec.type, v_rec.amount, v_valid_category_id, v_rec.wallet_id, null, v_tx_note,
    coalesce(p_transaction_date, current_date), v_rec.id, v_rec.next_due_date
  )
  on conflict (recurring_id, recurring_cycle_date)
    where recurring_id is not null and recurring_cycle_date is not null
    do nothing
  returning id into v_tx_id;

  v_next_due := public.compute_next_recurring_due_date(v_rec.next_due_date, v_rec.frequency, v_rec.day_of_month);

  update public.recurring_transactions
  set next_due_date = v_next_due, last_applied_at = now()
  where id = v_rec.id and user_id = v_user_id;

  return v_tx_id;
end;
$$;

revoke all on function public.apply_recurring_transaction(uuid, date) from public, anon;
grant execute on function public.apply_recurring_transaction(uuid, date) to authenticated, service_role;

create or replace function public.sync_due_auto_recurring_for_user(
  p_user_id uuid,
  p_today date default timezone('Asia/Jakarta', now())::date
)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_today date := coalesce(p_today, timezone('Asia/Jakarta', now())::date);
  v_current_month_start date := date_trunc('month', v_today)::date;
  v_rec record;
  v_valid_category_id uuid;
  v_tx_note text;
  v_cycle_date date;
  v_tx_id uuid;
  v_steps int;
  v_applied_count int := 0;
  v_needs_rollover boolean := false;
begin
  if p_user_id is null or (
    auth.uid() is distinct from p_user_id
    and not (auth.uid() is null and current_user in ('postgres', 'supabase_admin'))
  ) then
    raise exception 'Not authorized to sync auto-recurring schedules for this user' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 738192));

  for v_rec in
    select * from public.recurring_transactions r
    where r.user_id = p_user_id and r.is_active = true and r.auto_apply = true and r.next_due_date <= v_today
    order by r.next_due_date asc for update
  loop
    v_valid_category_id := null;
    if v_rec.category_id is not null then
      select c.id into v_valid_category_id from public.categories c
      where c.id = v_rec.category_id and (c.user_id = p_user_id or c.user_id is null)
        and c.type = v_rec.type and c.archived_at is null;
    end if;

    v_tx_note := left(coalesce(nullif(trim(coalesce(v_rec.note, '')), ''), v_rec.name), 140);
    v_cycle_date := v_rec.next_due_date;
    v_steps := 0;

    while v_cycle_date <= v_today and v_steps < 24 loop
      v_tx_id := null;
      insert into public.transactions (
        user_id, type, amount, category_id, wallet_id, destination_wallet_id, note,
        transaction_date, recurring_id, recurring_cycle_date
      ) values (
        p_user_id, v_rec.type, v_rec.amount, v_valid_category_id, v_rec.wallet_id, null, v_tx_note,
        v_cycle_date, v_rec.id, v_cycle_date
      )
      on conflict (recurring_id, recurring_cycle_date)
        where recurring_id is not null and recurring_cycle_date is not null
        do nothing
      returning id into v_tx_id;

      if v_tx_id is not null then
        v_applied_count := v_applied_count + 1;
        if v_cycle_date < v_current_month_start then
          v_needs_rollover := true;
        end if;
      end if;

      v_cycle_date := public.compute_next_recurring_due_date(v_cycle_date, v_rec.frequency, v_rec.day_of_month);
      v_steps := v_steps + 1;
    end loop;

    update public.recurring_transactions
    set next_due_date = v_cycle_date, last_applied_at = now()
    where id = v_rec.id and user_id = p_user_id;
  end loop;

  if v_needs_rollover then
    perform public.recalculate_monthly_rollovers(p_user_id);
  end if;

  return v_applied_count;
end;
$$;

revoke all on function public.sync_due_auto_recurring_for_user(uuid, date) from public, anon, authenticated;
grant execute on function public.sync_due_auto_recurring_for_user(uuid, date) to service_role;

create or replace function public.sync_due_auto_recurring(
  p_today date default timezone('Asia/Jakarta', now())::date
)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  return public.sync_due_auto_recurring_for_user(v_user_id, coalesce(p_today, timezone('Asia/Jakarta', now())::date));
end;
$$;

revoke all on function public.sync_due_auto_recurring(date) from public, anon;
grant execute on function public.sync_due_auto_recurring(date) to authenticated, service_role;

create or replace function public.process_due_auto_recurring_all()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_today date := timezone('Asia/Jakarta', now())::date;
  v_uid uuid;
  v_total int := 0;
begin
  for v_uid in
    select distinct r.user_id from public.recurring_transactions r
    where r.is_active = true and r.auto_apply = true and r.next_due_date <= v_today
  loop
    v_total := v_total + public.sync_due_auto_recurring_for_user(v_uid, v_today);
  end loop;

  if extract(day from v_today) = 1 then
    for v_uid in select distinct w.user_id from public.wallets w
    loop
      perform public.recalculate_monthly_rollovers(v_uid);
    end loop;
  end if;

  return v_total;
end;
$$;

revoke all on function public.process_due_auto_recurring_all() from public, anon, authenticated;
grant execute on function public.process_due_auto_recurring_all() to service_role;

-- ============================================================================
-- 6. DAILY PG_CRON SCHEDULE (00:05 WIB / 17:05 UTC)
-- ============================================================================

do $$
declare
  v_job_id bigint;
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema extensions;

    select jobid into v_job_id from cron.job
    where jobname = 'finance_journal_daily_auto_recurring' limit 1;

    if v_job_id is not null then
      perform cron.unschedule(v_job_id);
    end if;

    perform cron.schedule(
      'finance_journal_daily_auto_recurring',
      '5 17 * * *',
      'select public.process_due_auto_recurring_all();'
    );
  end if;
end;
$$;

-- Migration: Receivables tracker (Poin 1) & Recurring transactions (Poin 2)
-- Follows Finance Journal's security conventions: RLS, composite indexes,
-- updated_at triggers, and atomic security-invoker RPCs with FOR UPDATE locks.

-- ============================================================================
-- 1. PUBLIC.RECEIVABLES
-- ============================================================================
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

create index if not exists idx_receivables_user_status
  on public.receivables (user_id, status, created_at desc);

create index if not exists idx_receivables_wallet
  on public.receivables (receivable_wallet_id);

create or replace function public.set_receivables_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists receivables_set_updated_at on public.receivables;
create trigger receivables_set_updated_at
before update on public.receivables
for each row
execute function public.set_receivables_updated_at();

alter table public.receivables enable row level security;

drop policy if exists "receivables_select_own" on public.receivables;
create policy "receivables_select_own"
  on public.receivables for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "receivables_insert_own" on public.receivables;
create policy "receivables_insert_own"
  on public.receivables for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "receivables_update_own" on public.receivables;
create policy "receivables_update_own"
  on public.receivables for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "receivables_delete_own" on public.receivables;
create policy "receivables_delete_own"
  on public.receivables for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. PUBLIC.RECURRING_TRANSACTIONS
-- ============================================================================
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
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recurring_user_due
  on public.recurring_transactions (user_id, is_active, next_due_date asc);

create or replace function public.set_recurring_transactions_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recurring_transactions_set_updated_at on public.recurring_transactions;
create trigger recurring_transactions_set_updated_at
before update on public.recurring_transactions
for each row
execute function public.set_recurring_transactions_updated_at();

alter table public.recurring_transactions enable row level security;

drop policy if exists "recurring_select_own" on public.recurring_transactions;
create policy "recurring_select_own"
  on public.recurring_transactions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "recurring_insert_own" on public.recurring_transactions;
create policy "recurring_insert_own"
  on public.recurring_transactions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "recurring_update_own" on public.recurring_transactions;
create policy "recurring_update_own"
  on public.recurring_transactions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "recurring_delete_own" on public.recurring_transactions;
create policy "recurring_delete_own"
  on public.recurring_transactions for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. ATOMIC RPC: CREATE RECEIVABLE (WITH OPTIONAL TRANSFER)
-- ============================================================================
create or replace function public.create_receivable_with_transfer(
  p_receivable_wallet_id uuid,
  p_counterparty_name text,
  p_amount numeric,
  p_due_date date default null,
  p_note text default null,
  p_source_wallet_id uuid default null,
  p_transaction_date date default current_date
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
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
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if length(v_clean_name) = 0 then
    raise exception 'Nama peminjam atau pihak wajib diisi.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal piutang harus lebih dari 0.';
  end if;

  select w.id, w.type
  into v_rec_wallet
  from public.wallets w
  where w.id = p_receivable_wallet_id
    and w.user_id = v_user_id;

  if not found then
    raise exception 'Dompet saldo tertahan tidak ditemukan.';
  end if;

  if v_rec_wallet.type <> 'receivable' then
    raise exception 'Dompet penampung piutang harus bertipe Saldo Tertahan / Piutang.';
  end if;

  if p_source_wallet_id is not null then
    if p_source_wallet_id = p_receivable_wallet_id then
      raise exception 'Dompet sumber tidak boleh sama dengan dompet saldo tertahan.';
    end if;

    select w.id
    into v_src_wallet
    from public.wallets w
    where w.id = p_source_wallet_id
      and w.user_id = v_user_id;

    if not found then
      raise exception 'Dompet sumber tidak valid.';
    end if;

    v_tx_note := left(
      'Piutang: ' || v_clean_name || case when v_clean_note is not null then ' — ' || v_clean_note else '' end,
      140
    );

    insert into public.transactions (
      user_id,
      type,
      amount,
      wallet_id,
      destination_wallet_id,
      category_id,
      note,
      transaction_date
    )
    values (
      v_user_id,
      'transfer',
      p_amount,
      p_source_wallet_id,
      p_receivable_wallet_id,
      null,
      v_tx_note,
      coalesce(p_transaction_date, current_date)
    )
    returning id into v_tx_id;
  end if;

  insert into public.receivables (
    user_id,
    receivable_wallet_id,
    counterparty_name,
    amount,
    paid_amount,
    status,
    due_date,
    note,
    created_transaction_id
  )
  values (
    v_user_id,
    p_receivable_wallet_id,
    v_clean_name,
    p_amount,
    0,
    'open',
    p_due_date,
    v_clean_note,
    v_tx_id
  )
  returning id into v_receivable_id;

  return v_receivable_id;
end;
$$;

revoke all on function public.create_receivable_with_transfer(uuid, text, numeric, date, text, uuid, date) from public, anon;
grant execute on function public.create_receivable_with_transfer(uuid, text, numeric, date, text, uuid, date) to authenticated, service_role;

-- ============================================================================
-- 4. ATOMIC RPC: SETTLE RECEIVABLE (FULL OR PARTIAL + TRANSFER BACK)
-- ============================================================================
create or replace function public.settle_receivable(
  p_receivable_id uuid,
  p_destination_wallet_id uuid,
  p_pay_amount numeric,
  p_transaction_date date default current_date
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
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
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if p_pay_amount is null or p_pay_amount <= 0 then
    raise exception 'Nominal pelunasan harus lebih dari 0.';
  end if;

  select *
  into v_rec
  from public.receivables r
  where r.id = p_receivable_id
    and r.user_id = v_user_id
  for update;

  if not found then
    raise exception 'Item piutang tidak ditemukan.';
  end if;

  if v_rec.status <> 'open' then
    raise exception 'Piutang ini sudah berstatus lunas.';
  end if;

  v_remaining := v_rec.amount - v_rec.paid_amount;
  if p_pay_amount > v_remaining then
    raise exception 'Nominal pelunasan melebihi sisa piutang.';
  end if;

  if p_destination_wallet_id is null or p_destination_wallet_id = v_rec.receivable_wallet_id then
    raise exception 'Dompet tujuan pengembalian tidak valid.';
  end if;

  select w.id
  into v_dest_wallet
  from public.wallets w
  where w.id = p_destination_wallet_id
    and w.user_id = v_user_id;

  if not found then
    raise exception 'Dompet tujuan tidak ditemukan.';
  end if;

  v_new_paid := v_rec.paid_amount + p_pay_amount;
  v_is_full := v_new_paid >= v_rec.amount;

  v_tx_note := left(
    (case when v_is_full then 'Pelunasan piutang: ' else 'Cicilan piutang: ' end) || v_rec.counterparty_name,
    140
  );

  insert into public.transactions (
    user_id,
    type,
    amount,
    wallet_id,
    destination_wallet_id,
    category_id,
    note,
    transaction_date
  )
  values (
    v_user_id,
    'transfer',
    p_pay_amount,
    v_rec.receivable_wallet_id,
    p_destination_wallet_id,
    null,
    v_tx_note,
    coalesce(p_transaction_date, current_date)
  )
  returning id into v_tx_id;

  update public.receivables
  set
    paid_amount = v_new_paid,
    status = case when v_is_full then 'settled' else 'open' end,
    settled_at = case when v_is_full then now() else settled_at end
  where id = v_rec.id
    and user_id = v_user_id;

  return v_tx_id;
end;
$$;

revoke all on function public.settle_receivable(uuid, uuid, numeric, date) from public, anon;
grant execute on function public.settle_receivable(uuid, uuid, numeric, date) to authenticated, service_role;

-- ============================================================================
-- 5. ATOMIC RPC: APPLY RECURRING TRANSACTION (INSERT TX + ADVANCE NEXT DUE)
-- ============================================================================
create or replace function public.apply_recurring_transaction(
  p_recurring_id uuid,
  p_transaction_date date default current_date
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_rec record;
  v_valid_category_id uuid := null;
  v_tx_note text;
  v_tx_id uuid;
  v_next_month_first date;
  v_next_month_last_day int;
  v_target_day int;
  v_next_due date;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select *
  into v_rec
  from public.recurring_transactions r
  where r.id = p_recurring_id
    and r.user_id = v_user_id
  for update;

  if not found then
    raise exception 'Jadwal transaksi rutin tidak ditemukan.';
  end if;

  if not v_rec.is_active then
    raise exception 'Jadwal transaksi rutin sedang nonaktif.';
  end if;

  -- Check if category is still active & matching type; fallback to null if archived
  if v_rec.category_id is not null then
    select c.id
    into v_valid_category_id
    from public.categories c
    where c.id = v_rec.category_id
      and (c.user_id = v_user_id or c.user_id is null)
      and c.type = v_rec.type
      and c.archived_at is null;
  end if;

  v_tx_note := left(coalesce(nullif(trim(coalesce(v_rec.note, '')), ''), v_rec.name), 140);

  insert into public.transactions (
    user_id,
    type,
    amount,
    category_id,
    wallet_id,
    destination_wallet_id,
    note,
    transaction_date
  )
  values (
    v_user_id,
    v_rec.type,
    v_rec.amount,
    v_valid_category_id,
    v_rec.wallet_id,
    null,
    v_tx_note,
    coalesce(p_transaction_date, current_date)
  )
  returning id into v_tx_id;

  -- Advance next_due_date with accurate month-end clamping
  if v_rec.frequency = 'weekly' then
    v_next_due := v_rec.next_due_date + 7;
  else
    v_next_month_first := (date_trunc('month', v_rec.next_due_date)::date + interval '1 month')::date;
    v_next_month_last_day := extract(day from (v_next_month_first + interval '1 month - 1 day')::date)::int;
    v_target_day := least(
      coalesce(v_rec.day_of_month::int, extract(day from v_rec.next_due_date)::int),
      v_next_month_last_day
    );
    v_next_due := make_date(
      extract(year from v_next_month_first)::int,
      extract(month from v_next_month_first)::int,
      v_target_day
    );
  end if;

  update public.recurring_transactions
  set
    next_due_date = v_next_due,
    last_applied_at = now()
  where id = v_rec.id
    and user_id = v_user_id;

  return v_tx_id;
end;
$$;

revoke all on function public.apply_recurring_transaction(uuid, date) from public, anon;
grant execute on function public.apply_recurring_transaction(uuid, date) to authenticated, service_role;

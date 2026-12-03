-- Auto-recurring schedules (pg_cron + catch-up RPC + unique cycle lock)
-- and simplified always-on monthly wallet rollover without admin fees.
-- Historic rollover and admin-fee transactions remain intact.

-- 1. Schema updates
alter table public.recurring_transactions
  add column if not exists auto_apply boolean not null default false;

create index if not exists idx_recurring_auto_due
  on public.recurring_transactions (is_active, auto_apply, next_due_date asc)
  where is_active = true and auto_apply = true;

alter table public.transactions
  add column if not exists recurring_id uuid null references public.recurring_transactions(id) on delete set null;

alter table public.transactions
  add column if not exists recurring_cycle_date date null;

create unique index if not exists idx_transactions_recurring_cycle
  on public.transactions (recurring_id, recurring_cycle_date)
  where recurring_id is not null and recurring_cycle_date is not null;

alter table public.wallets
  alter column is_rollover_enabled set default true;

update public.wallets
set is_rollover_enabled = true
where is_rollover_enabled is false;

-- 2. Pure SQL due-date advancement helper
create or replace function public.compute_next_recurring_due_date(
  p_current_due date,
  p_frequency text,
  p_day_of_month smallint
)
returns date
language plpgsql
immutable
set search_path = public, pg_temp
as $$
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

-- 3. Simplified always-on rollover RPC (no new Biaya Admin Rekening rows generated)
create or replace function public.recalculate_monthly_rollovers(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
    raise exception 'Not authorized to recalculate rollovers for this user'
      using errcode = '42501';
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
    and c.type = 'income'
    and c.archived_at is null
    and lower(c.name) = 'bonus'
  order by (c.user_id is null)
  limit 1;

  select c.id into v_expense_category_id
  from public.categories c
  where (c.user_id = p_user_id or c.user_id is null)
    and c.type = 'expense'
    and c.archived_at is null
    and lower(c.name) like '%defisit%'
  order by (c.user_id is null)
  limit 1;

  for v_wallet in
    select w.id, w.created_at
    from public.wallets w
    where w.user_id = p_user_id
      and w.created_at < v_created_before
  loop
    v_system_key := 'rollover:' || v_current_month || ':' || v_wallet.id::text;

    select count(*) into v_existing_count
    from public.transactions t
    where t.user_id = p_user_id
      and t.wallet_id = v_wallet.id
      and t.transaction_date = v_current_month_start
      and t.type in ('income', 'expense')
      and t.note in (
        'Sisa uang bulan kemarin (Rollover)',
        'Defisit uang bulan kemarin (Rollover)'
      );

    if v_existing_count > 1 then
      raise exception
        'Multiple rollover rows found for wallet % in %. Reconcile the rows manually before recalculating.',
        v_wallet.id, v_current_month;
    end if;

    -- Adopt a single legacy/manual rollover row before reconciling.
    update public.transactions t
    set system_key = v_system_key
    where t.user_id = p_user_id
      and t.wallet_id = v_wallet.id
      and t.transaction_date = v_current_month_start
      and t.type in ('income', 'expense')
      and t.note in (
        'Sisa uang bulan kemarin (Rollover)',
        'Defisit uang bulan kemarin (Rollover)'
      )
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
      and (
        t.wallet_id = v_wallet.id
        or (t.type = 'transfer' and t.destination_wallet_id = v_wallet.id)
      );

    if v_balance = 0 then
      delete from public.transactions t
      where t.user_id = p_user_id
        and t.system_key = v_system_key;
      continue;
    end if;

    v_expected_type := case when v_balance > 0 then 'income' else 'expense' end;
    v_expected_amount := abs(v_balance);
    v_expected_note := case
      when v_balance > 0 then 'Sisa uang bulan kemarin (Rollover)'
      else 'Defisit uang bulan kemarin (Rollover)'
    end;
    v_expected_category_id := case
      when v_balance > 0 then v_income_category_id
      else v_expense_category_id
    end;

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

-- 4. Update 1-click manual recurring RPC to enforce recurring cycle uniqueness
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
    transaction_date,
    recurring_id,
    recurring_cycle_date
  )
  values (
    v_user_id,
    v_rec.type,
    v_rec.amount,
    v_valid_category_id,
    v_rec.wallet_id,
    null,
    v_tx_note,
    coalesce(p_transaction_date, current_date),
    v_rec.id,
    v_rec.next_due_date
  )
  on conflict (recurring_id, recurring_cycle_date)
    where recurring_id is not null and recurring_cycle_date is not null
    do nothing
  returning id into v_tx_id;

  v_next_due := public.compute_next_recurring_due_date(
    v_rec.next_due_date,
    v_rec.frequency,
    v_rec.day_of_month
  );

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

-- 5. Atomic idempotent auto-recurring sync RPCs
create or replace function public.sync_due_auto_recurring_for_user(
  p_user_id uuid,
  p_today date default timezone('Asia/Jakarta', now())::date
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
    raise exception 'Not authorized to sync auto-recurring schedules for this user'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 738192));

  for v_rec in
    select *
    from public.recurring_transactions r
    where r.user_id = p_user_id
      and r.is_active = true
      and r.auto_apply = true
      and r.next_due_date <= v_today
    order by r.next_due_date asc
    for update
  loop
    v_valid_category_id := null;
    if v_rec.category_id is not null then
      select c.id
      into v_valid_category_id
      from public.categories c
      where c.id = v_rec.category_id
        and (c.user_id = p_user_id or c.user_id is null)
        and c.type = v_rec.type
        and c.archived_at is null;
    end if;

    v_tx_note := left(coalesce(nullif(trim(coalesce(v_rec.note, '')), ''), v_rec.name), 140);
    v_cycle_date := v_rec.next_due_date;
    v_steps := 0;

    while v_cycle_date <= v_today and v_steps < 24 loop
      v_tx_id := null;

      insert into public.transactions (
        user_id,
        type,
        amount,
        category_id,
        wallet_id,
        destination_wallet_id,
        note,
        transaction_date,
        recurring_id,
        recurring_cycle_date
      )
      values (
        p_user_id,
        v_rec.type,
        v_rec.amount,
        v_valid_category_id,
        v_rec.wallet_id,
        null,
        v_tx_note,
        v_cycle_date,
        v_rec.id,
        v_cycle_date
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

      v_cycle_date := public.compute_next_recurring_due_date(
        v_cycle_date,
        v_rec.frequency,
        v_rec.day_of_month
      );
      v_steps := v_steps + 1;
    end loop;

    update public.recurring_transactions
    set
      next_due_date = v_cycle_date,
      last_applied_at = now()
    where id = v_rec.id
      and user_id = p_user_id;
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
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  return public.sync_due_auto_recurring_for_user(
    v_user_id,
    coalesce(p_today, timezone('Asia/Jakarta', now())::date)
  );
end;
$$;

revoke all on function public.sync_due_auto_recurring(date) from public, anon;
grant execute on function public.sync_due_auto_recurring(date) to authenticated, service_role;

create or replace function public.process_due_auto_recurring_all()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := timezone('Asia/Jakarta', now())::date;
  v_uid uuid;
  v_total int := 0;
begin
  for v_uid in
    select distinct r.user_id
    from public.recurring_transactions r
    where r.is_active = true
      and r.auto_apply = true
      and r.next_due_date <= v_today
  loop
    v_total := v_total + public.sync_due_auto_recurring_for_user(v_uid, v_today);
  end loop;

  if extract(day from v_today) = 1 then
    for v_uid in
      select distinct w.user_id
      from public.wallets w
    loop
      perform public.recalculate_monthly_rollovers(v_uid);
    end loop;
  end if;

  return v_total;
end;
$$;

revoke all on function public.process_due_auto_recurring_all() from public, anon, authenticated;
grant execute on function public.process_due_auto_recurring_all() to service_role;

-- 6. Daily background pg_cron schedule at 00:05 WIB (17:05 UTC)
do $$
declare
  v_job_id bigint;
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema extensions;

    select jobid into v_job_id
    from cron.job
    where jobname = 'finance_journal_daily_auto_recurring'
    limit 1;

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

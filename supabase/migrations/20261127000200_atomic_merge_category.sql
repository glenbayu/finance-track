-- Atomic category merge RPC: moves transactions, templates, and budgets
-- (combining monthly budget amounts if both source and target exist in the same
-- month) and archives the source category in a single transaction.

create or replace function public.merge_user_category(
  p_source_id uuid,
  p_target_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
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

  select c.id, c.type, c.user_id
  into v_source
  from public.categories c
  where c.id = p_source_id
    and c.user_id = v_user_id;

  if not found then
    raise exception 'Kategori tidak ditemukan atau bukan milik kamu.';
  end if;

  select c.id, c.type, c.archived_at
  into v_target
  from public.categories c
  where c.id = p_target_id
    and (c.user_id = v_user_id or c.user_id is null);

  if not found then
    raise exception 'Kategori tujuan tidak valid.';
  end if;

  if v_target.archived_at is not null then
    raise exception 'Kategori tujuan masih diarsipkan. Aktifkan dulu sebelum merge.';
  end if;

  if v_target.type is distinct from v_source.type then
    raise exception 'Merge hanya boleh antar kategori dengan tipe yang sama.';
  end if;

  -- Reconcile colliding monthly budgets first by adding source amounts into target.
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
      select 1
      from public.budgets target_b
      where target_b.user_id = v_user_id
        and target_b.category_id = p_target_id
        and target_b.month = source_b.month
    );

  update public.budgets
  set category_id = p_target_id
  where user_id = v_user_id
    and category_id = p_source_id;

  update public.transactions
  set category_id = p_target_id
  where user_id = v_user_id
    and category_id = p_source_id;

  update public.quick_add_templates
  set category_id = p_target_id
  where user_id = v_user_id
    and category_id = p_source_id;

  update public.categories
  set archived_at = now()
  where id = p_source_id
    and user_id = v_user_id;
end;
$$;

revoke all on function public.merge_user_category(uuid, uuid) from public, anon;
grant execute on function public.merge_user_category(uuid, uuid) to authenticated, service_role;

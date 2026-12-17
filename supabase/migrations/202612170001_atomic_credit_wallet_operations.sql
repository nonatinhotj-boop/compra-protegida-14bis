-- Applied to Supabase project ttbequbnixfcfrbofxmy on 2026-12-17.
-- See docs/INTEGRACOES_E_CREDITO.md for operational notes.
create or replace function public.consume_protection_credit(
  p_provider text,
  p_quantity integer default 1,
  p_description text default 'Consulta de proteção'
) returns integer
language plpgsql security definer set search_path = public, auth
as $$
declare v_user uuid := auth.uid(); v_balance integer;
begin
  if v_user is null then raise exception 'Sessão necessária'; end if;
  if p_provider not in ('serasa','spc') then raise exception 'Provedor inválido'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 then raise exception 'Quantidade inválida'; end if;
  insert into public.credit_wallets(user_id,balance) values(v_user,0) on conflict(user_id) do nothing;
  select balance into v_balance from public.credit_wallets where user_id=v_user for update;
  if v_balance < p_quantity then raise exception 'Créditos insuficientes'; end if;
  update public.credit_wallets set balance=balance-p_quantity,updated_at=now()
    where user_id=v_user returning balance into v_balance;
  insert into public.credit_ledger(user_id,provider,entry_type,quantity,description)
    values(v_user,p_provider,'usage',p_quantity,left(coalesce(p_description,'Consulta de proteção'),500));
  return v_balance;
end; $$;

create or replace function public.grant_protection_credit(
  p_user_id uuid,p_provider text,p_quantity integer,p_description text,p_reference_id text default null
) returns integer
language plpgsql security definer set search_path = public, auth
as $$
declare v_balance integer;
begin
  if auth.role() <> 'service_role' then raise exception 'Operação restrita ao servidor'; end if;
  if p_user_id is null or p_provider not in ('serasa','spc') then raise exception 'Parâmetros inválidos'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100000 then raise exception 'Quantidade inválida'; end if;
  insert into public.credit_wallets(user_id,balance) values(p_user_id,p_quantity)
  on conflict(user_id) do update set balance=public.credit_wallets.balance+p_quantity,updated_at=now()
  returning balance into v_balance;
  insert into public.credit_ledger(user_id,provider,entry_type,quantity,description,reference_id)
  values(p_user_id,p_provider,'adjustment',p_quantity,left(coalesce(p_description,'Crédito concedido pelo servidor'),500),p_reference_id);
  return v_balance;
end; $$;

revoke all on function public.consume_protection_credit(text,integer,text) from public,anon;
grant execute on function public.consume_protection_credit(text,integer,text) to authenticated;
revoke all on function public.grant_protection_credit(uuid,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.grant_protection_credit(uuid,text,integer,text,text) to service_role;

-- CRM › Metas (/crm/crm-automacao) — correção dos gatilhos de 20261228120000_crm_metas_painel.sql.
-- As metas e os indicadores gravam com INSERT ... ON CONFLICT DO UPDATE. Nesse comando o Postgres dispara o
-- gatilho BEFORE INSERT mesmo quando a linha já existe, e depois o BEFORE UPDATE. Por isso:
--   1) cada alteração gravava duas revisões, a primeira com "antes" vazio (e regravar o mesmo valor também gravava);
--   2) lançar o realizado depois de fechar o mês era recusado quando o indicador já tinha alvo.
-- Agora a trava fica no BEFORE e a revisão vai para um gatilho AFTER, que só dispara para o que de fato aconteceu.
-- NÃO APLICAR sem o "Confirmo" do Gelson (Art. 14).

create or replace function public.crm_metas_guarda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.crm_metas_fechamento f where f.ano = new.ano and f.mes = new.mes) then
    raise exception 'Mês fechado: as metas de %/% não podem mais ser alteradas.', lpad(new.mes::text, 2, '0'), new.ano
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function public.crm_metas_guarda() from public, anon, authenticated;

create or replace function public.crm_metas_revisao() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_antes numeric(14,2);
begin
  if tg_op = 'UPDATE' then v_antes := old.valor; end if;
  if v_antes is distinct from new.valor then
    insert into public.crm_metas_revisoes (ano, mes, tipo, chave, antes, depois, motivo)
    values (new.ano, new.mes, new.tipo, new.chave, v_antes, new.valor, nullif(current_setting('vp.crm_motivo', true), ''));
  end if;
  return null;
end $$;
revoke all on function public.crm_metas_revisao() from public, anon, authenticated;
drop trigger if exists trg_crm_metas_revisao on public.crm_metas;
create trigger trg_crm_metas_revisao after insert or update on public.crm_metas
  for each row execute function public.crm_metas_revisao();

create or replace function public.crm_indicadores_guarda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.crm_metas_fechamento f where f.ano = new.ano and f.mes = new.mes)
     and new.alvo is distinct from (select i.alvo from public.crm_indicadores_mensais i
                                     where i.ano = new.ano and i.mes = new.mes and i.indicador = new.indicador) then
    raise exception 'Mês fechado: o alvo de %/% não pode mais ser alterado.', lpad(new.mes::text, 2, '0'), new.ano
      using errcode = 'check_violation';
  end if;
  new.atualizado_em := now();
  new.atualizado_por := lower(coalesce(public.vp_email(), ''));
  return new;
end $$;
revoke all on function public.crm_indicadores_guarda() from public, anon, authenticated;

create or replace function public.crm_indicadores_revisao() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_alvo numeric(14,2);
  v_realizado numeric(14,2);
  v_motivo text := nullif(current_setting('vp.crm_motivo', true), '');
begin
  if tg_op = 'UPDATE' then v_alvo := old.alvo; v_realizado := old.realizado; end if;
  if v_alvo is distinct from new.alvo then
    insert into public.crm_metas_revisoes (ano, mes, tipo, chave, antes, depois, motivo)
    values (new.ano, new.mes, 'indicador', new.indicador || ':alvo', v_alvo, new.alvo, v_motivo);
  end if;
  if v_realizado is distinct from new.realizado then
    insert into public.crm_metas_revisoes (ano, mes, tipo, chave, antes, depois, motivo)
    values (new.ano, new.mes, 'indicador', new.indicador || ':realizado', v_realizado, new.realizado, v_motivo);
  end if;
  return null;
end $$;
revoke all on function public.crm_indicadores_revisao() from public, anon, authenticated;
drop trigger if exists trg_crm_indicadores_revisao on public.crm_indicadores_mensais;
create trigger trg_crm_indicadores_revisao after insert or update on public.crm_indicadores_mensais
  for each row execute function public.crm_indicadores_revisao();

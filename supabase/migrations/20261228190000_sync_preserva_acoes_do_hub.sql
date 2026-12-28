-- A sincronia do vpsistema não apaga as ações que só existem no hub (28/12/2026, pedido do Gelson).
-- Achado: as permissões dadas ao Jurídico em 26/12 foram apagadas pela sincronia, porque o portal não as tem.
-- Única mudança na função: a lista abaixo fica fora do delete. O resto é igual ao que está no banco.
create or replace function public.vpsistema_set_alcadas(p_email text, p_caps text[], p_modulos text[])
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $$
declare
  pid uuid; n_del int; n_ins int; n_aloc int := 0;
  so_do_hub constant text[] := array[
    'contrato-instalador.rescindir', 'contrato-instalador.importar', 'contrato-instalador.alterar_clausula',
    'contrato-venda-equipamentos.alterar_clausula', 'juridico.importar_contrato'];
begin
  select id into pid from public.perfis where lower(email) = lower(p_email) limit 1;
  if pid is null then
    return jsonb_build_object('ok', false, 'email', p_email, 'motivo', 'sem_perfil_no_hub');
  end if;
  if exists (select 1 from public.perfis where id = pid and acesso_manual) then
    return jsonb_build_object('ok', true, 'email', p_email, 'pulado', 'acesso_manual');
  end if;
  delete from public.alcadas_capacidade
  where perfil_id = pid and modulo = any (p_modulos)
    and not ((modulo || '.' || capacidade) = any (coalesce(p_caps, '{}')))
    and not ((modulo || '.' || capacidade) = any (so_do_hub));
  get diagnostics n_del = row_count;
  insert into public.alcadas_capacidade (perfil_id, modulo, capacidade, concedido_por, concedido_em)
  select pid, split_part(c, '.', 1), split_part(c, '.', 2), 'vpsistema', now()
  from unnest(coalesce(p_caps, '{}')) as c
  on conflict (perfil_id, modulo, capacidade) do nothing;
  get diagnostics n_ins = row_count;
  begin
    n_aloc := public.vpsistema_completar_alocacoes(pid);
  exception when others then
    raise warning 'vpsistema_completar_alocacoes falhou para %: %', p_email, sqlerrm;
  end;
  return jsonb_build_object('ok', true, 'email', p_email, 'removidas', n_del, 'incluidas', n_ins, 'grupos_menu_incluidos', n_aloc);
end;
$$;

-- Cleiton Domingos (Jurídico): as cinco ações, confirmadas pelo Gelson.
insert into public.alcadas_capacidade (perfil_id, modulo, capacidade, concedido_por)
select '76dc959a-3e33-4324-a29c-199fd9cfe3cc', split_part(c, '.', 1), split_part(c, '.', 2), 'gelson (28/12/2026)'
from unnest(array['contrato-instalador.rescindir', 'contrato-instalador.importar', 'contrato-instalador.alterar_clausula',
  'contrato-venda-equipamentos.alterar_clausula', 'juridico.importar_contrato']) c
where exists (select 1 from public.perfis where id = '76dc959a-3e33-4324-a29c-199fd9cfe3cc')
on conflict (perfil_id, modulo, capacidade) do nothing;

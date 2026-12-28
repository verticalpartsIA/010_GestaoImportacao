-- Contrato PADRÃO editável pelo Jurídico (28/12/2026). Cada linha é uma publicação completa (a lista de alterações vigente
-- sobre o texto do sistema). Vale a mais recente; nada se edita nem se apaga. Contrato já criado guarda a própria cópia.
create table if not exists public.contrato_padrao_versoes (
  id bigint generated always as identity primary key,
  documento text not null check (documento in ('venda', 'instalador', 'distrato', 'rescisao')),
  alteracoes jsonb not null default '[]'::jsonb check (jsonb_typeof(alteracoes) = 'array'),
  publicado_por text not null default public.vp_email(),
  publicado_em timestamptz not null default now()
);
create index if not exists contrato_padrao_versoes_vigente on public.contrato_padrao_versoes (documento, id desc);

alter table public.contrato_padrao_versoes enable row level security;
revoke all on public.contrato_padrao_versoes from public, anon, authenticated;
grant select, insert on public.contrato_padrao_versoes to authenticated;

drop policy if exists contrato_padrao_ler on public.contrato_padrao_versoes;
create policy contrato_padrao_ler on public.contrato_padrao_versoes for select to authenticated
  using (public.vp_usuario_ativo());
drop policy if exists contrato_padrao_publicar on public.contrato_padrao_versoes;
create policy contrato_padrao_publicar on public.contrato_padrao_versoes for insert to authenticated
  with check (public.vp_usuario_ativo() and public.vp_tem_capacidade('juridico', 'editar_padrao') and publicado_por = public.vp_email());

-- A alçada é só do hub: a sincronia do vpsistema não pode apagá-la (mesma função de 20261228190000, com um item a mais).
create or replace function public.vpsistema_set_alcadas(p_email text, p_caps text[], p_modulos text[])
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $$
declare
  pid uuid; n_del int; n_ins int; n_aloc int := 0;
  so_do_hub constant text[] := array[
    'contrato-instalador.rescindir', 'contrato-instalador.importar', 'contrato-instalador.alterar_clausula',
    'contrato-venda-equipamentos.alterar_clausula', 'juridico.importar_contrato', 'juridico.editar_padrao'];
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

-- Só o Cleiton muda o padrão (resposta dele, confirmada pelo Gelson).
insert into public.alcadas_capacidade (perfil_id, modulo, capacidade, concedido_por)
select '76dc959a-3e33-4324-a29c-199fd9cfe3cc', 'juridico', 'editar_padrao', 'gelson (28/12/2026)'
where exists (select 1 from public.perfis where id = '76dc959a-3e33-4324-a29c-199fd9cfe3cc')
on conflict (perfil_id, modulo, capacidade) do nothing;

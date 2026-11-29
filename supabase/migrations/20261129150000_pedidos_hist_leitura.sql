-- Pedidos (Suprimentos & Importação › Pedidos) passa a ler os Pedidos de Compra do Omie, inclusive esta cópia
-- (importacao_varejo_pedidos_hist, gravada só pela Edge Function). Antes a tabela tinha RLS ligada e NENHUMA política:
-- o navegador lia 0 linhas, sem erro. Achado da revisão do PR #1479 (29/11/2026).
--
-- Só ADITIVA e só LEITURA: usuário autenticado e ativo (mesmo padrão das outras tabelas fechadas, Art. 26).
-- Quem grava continua sendo só a função do servidor (service_role). Anon continua sem acesso.
alter table public.importacao_varejo_pedidos_hist enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'importacao_varejo_pedidos_hist' and policyname = 'vp_int_sel') then
    create policy vp_int_sel on public.importacao_varejo_pedidos_hist
      for select to authenticated using ((select public.vp_usuario_ativo()));
  end if;
end $$;

revoke all on public.importacao_varejo_pedidos_hist from anon;
grant select on public.importacao_varejo_pedidos_hist to authenticated;

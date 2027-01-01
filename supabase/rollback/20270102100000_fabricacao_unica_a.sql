-- Desfaz a parte A da Fabricação única. As marcações de etapa ficam: são as mesmas tabelas de antes.
-- Colunas e histórico FICAM de propósito (guardam quem conferiu). Para apagar também, ver o bloco comentado no fim: é exclusão de dado e pede outro "Confirmo".
drop trigger if exists trg_fab_guarda_conferencia on public.pcp_ordens;
drop function if exists public.fab_guarda_conferencia();
drop trigger if exists trg_fab_corrimao_nasce on public.pcp_ordens;
drop function if exists public.fab_corrimao_nasce();
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('fab_ordens_listar', 'fab_minhas_permissoes', 'fab_ordem_obter', 'fab_etapa_marcar', 'fab_problema', 'fab_ordem_conferir', 'fab_ordem_reabrir', 'fab_ordem_cancelar', 'fab_corrimao_liberar', 'fab_sobra_registrar', 'fab_link_obter',
       'public_oficina_obter', 'public_oficina_marcar', 'public_oficina_problema', '_fab_oficina_entrada', '_fab_do_token', '_fab_problema', '_fab_marcar', '_fab_exigir_aberta', '_fab_travar', '_fab_json', '_fab_linhas', '_fab_pecas', '_fab_comecou', '_fab_metros', '_fab_pode_liberar', '_fab_mae', '_fab_abertas', '_fab_do_mesmo_pedido', '_fab_codigo',
       '_fab_problemas', '_fab_passos', '_fab_pedido', '_fab_log', '_fab_exigir_ver', '_fab_tipos_visiveis', '_fab_eh_tipo') loop
    execute format('drop function if exists %s cascade', f.s);
  end loop;
end $$;
alter table public.pcp_ordens alter column liberada_em drop default;
-- Exclusão de dado (não rodar junto):
--   drop table public.fab_historico;
--   alter table public.pcp_ordens drop column liberada_em, drop column liberada_por, drop column devolvida_motivo, drop column conferida_em, drop column conferida_por, drop column conferente_montou, drop column omie_op_numero, drop column item_seq;
-- codigo_produto volta a ser obrigatório só se nenhum problema em texto foi gravado:
--   update public.fabricacao_quadro_ocorrencias set codigo_produto = 'PROBLEMA' where codigo_produto is null; alter table public.fabricacao_quadro_ocorrencias alter column codigo_produto set not null;
--   update public.fab_ocorrencias set codigo_produto = 'PROBLEMA' where codigo_produto is null; alter table public.fab_ocorrencias alter column codigo_produto set not null;
notify pgrst, 'reload schema';

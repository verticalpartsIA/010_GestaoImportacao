-- Tira leitura e escrita da chave pública nas duas tabelas de importação que têm fornecedor + preço de compra.
-- Aplicada em 31/12/2026 com o "Confirmo" do Gelson (Art. 14).
-- Classe leitura_interna: só usuário ativo com sessão lê; gravar fica só com as funções do servidor (service_role).
-- Desfazer: select public.vp_reabrir_tabela('importacao_varejo_fornecedor'); select public.vp_reabrir_tabela('importacao_varejo_nf_import');
--   grant insert, update on public.importacao_varejo_fornecedor, public.importacao_varejo_nf_import to authenticated;
select public.vp_fechar_tabela('importacao_varejo_fornecedor', 'leitura_interna', 'custo_fornecedor_20261231');
select public.vp_fechar_tabela('importacao_varejo_nf_import', 'leitura_interna', 'custo_fornecedor_20261231');
revoke insert, update, delete, truncate on public.importacao_varejo_fornecedor, public.importacao_varejo_nf_import from authenticated;

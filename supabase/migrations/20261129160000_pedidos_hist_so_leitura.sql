-- importacao_varejo_pedidos_hist: o papel `authenticated` recebeu, por padrão do Supabase, TODOS os privilégios na tabela
-- (inclusive escrita e TRUNCATE). Só a leitura é necessária (tela Pedidos). A escrita já era negada pela RLS (só existe a
-- política de SELECT) e quem grava é a Edge Function com a chave de serviço; aqui se retira o privilégio também. (30/11/2026)
--
-- Só RETIRA privilégio de `authenticated`; `service_role` e a política de leitura (vp_int_sel) não mudam.
-- Desfazer: grant insert, update, delete, truncate, references, trigger on public.importacao_varejo_pedidos_hist to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.importacao_varejo_pedidos_hist from authenticated;

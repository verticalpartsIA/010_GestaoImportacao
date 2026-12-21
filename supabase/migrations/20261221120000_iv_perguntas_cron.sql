-- Agenda a conferência das respostas às perguntas por item: a cada 10 minutos (mesmo ritmo da leitura do Inbox).
-- Aplicar só com "Confirmo" (Art. 14). Pré-requisito: 20261221110000_iv_perguntas_conferir_respostas.sql.
select cron.schedule('iv-perguntas-conferir-respostas', '*/10 * * * *', $$ select public.iv_perguntas_conferir_respostas() $$);

-- Fiscal & Reforma (5.7), fase 2: leituras diárias (só leitura). Aplicar só depois de publicar as Edge Functions
-- sync-fiscal-itens e sync-fiscal-classificacoes e de uma primeira leitura manual bem-sucedida (Art. 14, "Confirmo").
-- Itens do Omie às 06:00 UTC (03:00 de Brasília), depois da leitura da CRM › Análise (05:15 UTC);
-- tabela da Receita às 06:40 UTC (03:40 de Brasília).
-- Desfazer: select cron.unschedule('sync-fiscal-itens-diario'); select cron.unschedule('sync-fiscal-classificacoes-diario');
do $$
begin
  perform cron.schedule('sync-fiscal-itens-diario', '0 6 * * *', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-fiscal-itens',
      headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', %L),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000)
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
  perform cron.schedule('sync-fiscal-classificacoes-diario', '40 6 * * *', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-fiscal-classificacoes',
      headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', %L),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000)
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $$;

-- CRM › Análise: leitura diária do Omie (só leitura) às 05:15 UTC (02:15 de Brasília). docs/modulos/02_crm.md, 2.5.12.
-- Aplicada com o "Confirmo" do Gelson (Art. 14). Desfazer: select cron.unschedule('sync-analise-omie-diario');
do $$
begin
  perform cron.schedule('sync-analise-omie-diario', '15 5 * * *', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-analise-omie',
      headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', %L),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000)
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $$;

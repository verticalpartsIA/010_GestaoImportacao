-- Consulta de Preços: leitura diária das notas do Omie (só leitura) às 06:30 UTC (03:30 de Brasília). docs/modulos/04_comercial_pre_venda.md, 4.7.
-- Aplicada em 31/12/2026 com o "Confirmo" do Gelson (Art. 14), depois da publicação da função sync-consulta-precos.
-- Desfazer: select cron.unschedule('sync-consulta-precos-diario');
do $$
begin
  perform cron.schedule('sync-consulta-precos-diario', '30 6 * * *', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-consulta-precos',
      headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', %L),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000)
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $$;

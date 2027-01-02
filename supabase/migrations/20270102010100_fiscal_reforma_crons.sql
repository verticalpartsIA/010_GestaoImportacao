-- Fiscal & Reforma (5.7), fase 2: leitura diária dos itens do Omie (só leitura), às 06:00 UTC (03:00 de Brasília),
-- depois da leitura da CRM › Análise (05:15 UTC). Aplicada em 02/01/2027 com a escolha do Gelson ("1": ligar a leitura
-- diária do Omie e testar o endereço piloto da Receita), depois da primeira leitura conferida (Art. 14).
-- A tabela da Receita não tem leitura diária: muda pouco e é atualizada pelo botão da aba Notas.
-- Desfazer: select cron.unschedule('sync-fiscal-itens-diario');
do $$
begin
  perform cron.schedule('sync-fiscal-itens-diario', '0 6 * * *', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-fiscal-itens',
      headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', %L),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000)
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $$;

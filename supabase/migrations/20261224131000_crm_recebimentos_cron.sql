-- Aplicar SÓ DEPOIS de publicar a função sync-recebimentos-omie. (Aplicado em 24/12/2026.)
-- A cada hora, seg–sex, das 8h às 19h de Brasília (5 min depois da leitura das vendas).
select cron.schedule('sync-recebimentos-omie-hora', '30 11-22 * * 1-5', $cmd$
  select net.http_post(
    url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-recebimentos-omie',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
      'Authorization', 'Bearer sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
$cmd$);

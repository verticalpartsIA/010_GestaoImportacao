-- Aplicar SÓ DEPOIS de publicar a função sync-vendas-omie.
-- A cada hora, seg–sex, das 8h às 19h de Brasília. Lê os pedidos alterados nos últimos 3 dias.
select cron.schedule('sync-vendas-omie-hora', '25 11-22 * * 1-5', $cmd$
  select net.http_post(
    url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-vendas-omie',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
      'Authorization', 'Bearer sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
$cmd$);

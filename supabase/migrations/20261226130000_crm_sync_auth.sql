-- CRM › Vendas e Metas — Fase 4 (issue #1547): fecha a autenticação de sync-vendas-omie e sync-recebimentos-omie.
-- Mesmo padrão já em produção em boletos-avisos (20261111100000_boletos_avisos.sql): o pg_cron chama com
-- x-cron-secret (conferido por public.segredo_valido, já existente); a tela da gestão chama com o JWT do
-- usuário logado, conferido pela RPC abaixo. public.app_secrets e public.segredo_valido NÃO são recriados
-- aqui — já existem em produção desde a migration do boletos-avisos.

-- 1) Quem da gestão pode chamar as 2 funções pela tela: usuário ATIVO (vp_email_ativo(), a mesma função que
--    vp_usuario_ativo() usa por trás, conferindo public.perfis — conferida no código-fonte antes de escrever
--    esta migration, para não divergir) e cadastrado em public.crm_gestores — a mesma dupla condição de
--    public.crm_metas_pode(), só que parametrizada: a Edge Function roda como service_role (sem JWT próprio
--    em auth.jwt()); o e-mail do chamador vem de GET /auth/v1/user com o Bearer recebido na requisição.
create or replace function public.crm_gestor_email(p_email text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.vp_email_ativo(lower(trim(coalesce(p_email, ''))))
     and exists (select 1 from public.crm_gestores g where g.email = lower(trim(coalesce(p_email, ''))));
$$;
revoke all on function public.crm_gestor_email(text) from public, anon, authenticated;
grant execute on function public.crm_gestor_email(text) to service_role;

-- 2) Crons: mesmo nome e horário de sempre, só acrescentando o header x-cron-secret (lido de app_secrets em
--    tempo de agendamento, nunca escrito em texto claro neste arquivo — Art. 28). Recria em vez de só trocar
--    o corpo do job, seguindo o padrão já usado em 20261021120000_estoque_omie_endereco_fila.sql (checa se
--    existe antes de cron.unschedule, pois a função dá erro chamada sobre um job inexistente).
do $$
begin
  if exists (select 1 from cron.job where jobname = 'sync-vendas-omie-hora') then
    perform cron.unschedule('sync-vendas-omie-hora');
  end if;
  perform cron.schedule('sync-vendas-omie-hora', '25 11-22 * * 1-5', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-vendas-omie',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
        'Authorization', 'Bearer sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
        'x-cron-secret', %L
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000
    );
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'sync-recebimentos-omie-hora') then
    perform cron.unschedule('sync-recebimentos-omie-hora');
  end if;
  perform cron.schedule('sync-recebimentos-omie-hora', '30 11-22 * * 1-5', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-recebimentos-omie',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
        'Authorization', 'Bearer sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
        'x-cron-secret', %L
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000
    );
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $$;

notify pgrst, 'reload schema';

-- Cadastros: clientes novos do Omie entram 1x/dia pela função sync-clientes-omie (publicar a função ANTES).
-- Desfazer: select cron.unschedule('sync-clientes-omie-diario'); e recriar o gatilho sem a condição do Omie.

-- O que vem do Omie (tem código e nenhum usuário) não gera o evento "Cliente cadastrado" (um aviso por cliente).
create or replace function public.trg_evfluxo_cliente_cadastrado() returns trigger
language plpgsql security definer set search_path = public as $$
declare ator text;
begin
  if new.codigo_cliente_omie is not null and new.criado_por is null then return new; end if;
  begin
    select nome into ator from perfis where id = new.criado_por;
    insert into eventos_fluxo(modulo, evento, alvo_label, alvo_id, ator_nome, ator_papel)
    values ('Comercial', 'Cliente cadastrado',
      concat_ws(' · ', coalesce(nullif(trim(new.razao_social),''), nullif(trim(new.nome_fantasia),'')),
        nullif(concat_ws('/', nullif(trim(coalesce(new.endereco_cidade, new.cidade)),''), nullif(trim(coalesce(new.endereco_estado, new.estado::text)),'')),'')),
      new.id::text, coalesce(ator, 'Vendedor'), 'Vendedor');
  exception when others then null;
  end;
  return new;
end $$;

-- 06:40 de Brasília, todo dia. O valor do segredo é lido do banco e não vai para o repositório.
do $do$
begin
  perform cron.schedule('sync-clientes-omie-diario', '40 9 * * *', format($cmd$
    select net.http_post(
      url := 'https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/sync-clientes-omie',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'apikey', 'sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
        'Authorization', 'Bearer sb_publishable_aPe0GZxLn9orlrNYFr8U1g_xnMfNgcP',
        'x-cron-secret', %L),
      body := '{}'::jsonb, timeout_milliseconds := 120000);
  $cmd$, (select valor from public.app_secrets where nome = 'cron_secret')));
end $do$;

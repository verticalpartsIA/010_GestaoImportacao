-- Teste da migration 20261228210000 num Postgres DESCARTÁVEL (cria stubs; nunca rodar em produção).
\set ON_ERROR_STOP 1
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
create schema verti_historico;
create table verti_historico.grupos (jid text primary key, nome text);
create table verti_historico.mensagens (msg_id text, grupo_jid text, enviada_em timestamptz, da_verti boolean default false, copiada_em timestamptz default '2026-03-28 00:00+00', unique (grupo_jid, msg_id));
create table public.dossier_obra (id text primary key);
create table public.dossier_responsaveis (id text primary key, dossier_id text, etapa text, responsavel text, assigned_at timestamptz, notes text, unique (dossier_id, etapa));
create function public.vp_usuario_ativo() returns boolean language sql stable as $$ select true $$;
create function public.vp_email() returns text language sql stable as $$ select 'teste@exemplo' $$;
insert into verti_historico.grupos values ('g1','(INTERNO) ALVORADA');
insert into verti_historico.mensagens values ('m1','g1','2026-03-26 01:00+00',false), ('m2','g1','2026-03-27 12:00+00',true);
insert into public.dossier_obra values ('D1');
insert into public.dossier_responsaveis values ('x','D1','comercial','Outra Pessoa',now(),null), ('y','D1','rh','',now(),null);
\i supabase/migrations/20261228210000_obra_historico_conversa.sql
do $$
declare r jsonb;
begin
  assert (select responsavel from dossier_responsaveis where dossier_id='D1' and etapa='comercial') = 'Outra Pessoa', 'sobrescreveu';
  assert (select responsavel from dossier_responsaveis where dossier_id='D1' and etapa='rh') = 'Karla Silva', 'vazio';
  assert (select count(*) from dossier_responsaveis where dossier_id='D1') = 6, 'seis areas';
  insert into dossier_obra values ('D2');
  assert (select count(*) from dossier_responsaveis where dossier_id='D2') = 6, 'gatilho';
  r := obra_historico_registrar('[
    {"grupo_jid":"g1","categoria":"marco","texto":"Acontecimento de teste com tamanho bom","msg_ids":["m1"]},
    {"grupo_jid":"g1","categoria":"marco","texto":"Mensagem do robo nao pode ser origem","msg_ids":["m2"]},
    {"grupo_jid":"g1","categoria":"marco","texto":"Ligar para 11 99999-8888 amanha cedo","msg_ids":["m1"]},
    {"grupo_jid":"zz","categoria":"marco","texto":"Grupo que nao tem vinculo com obra","msg_ids":["m1"]},
    {"grupo_jid":"g1","categoria":"marco","texto":"Sem mensagem de origem nenhuma aqui","msg_ids":[]}]');
  assert (r->>'novos')::int = 1 and jsonb_array_length(r->'recusados') = 4, r::text;
  assert (select data from obra_historico_conversa) = date '2026-03-25', 'data em Brasilia';
  r := obra_historico_registrar('[{"grupo_jid":"g1","categoria":"marco","texto":"Acontecimento de teste com tamanho bom","msg_ids":["m1"]}]');
  assert (r->>'repetidos')::int = 1, 'repetido';
  assert (select msg_ids from obra_historico_pendentes()) = array['m1'], 'pendentes';
  perform obra_historico_marcar_lido('g1', (select ate from obra_historico_pendentes()));
  assert not exists (select 1 from obra_historico_pendentes()), 'lido';
  perform obra_historico_ocultar(1, true, 'errado');
  assert (select oculto_por from obra_historico_conversa) = 'teste@exemplo', 'ocultar';
  assert not has_table_privilege('anon','public.obra_historico_conversa','select'), 'anon le';
  assert not has_table_privilege('authenticated','public.obra_historico_conversa','insert'), 'auth insere';
  assert not has_function_privilege('anon','public.obra_historico_registrar(jsonb)','execute'), 'anon grava';
  assert not has_function_privilege('authenticated','public.obra_historico_registrar(jsonb)','execute'), 'auth grava';
  raise notice 'OK';
end $$;

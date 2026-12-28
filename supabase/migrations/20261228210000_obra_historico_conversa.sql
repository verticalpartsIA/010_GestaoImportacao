-- Histórico da obra montado das conversas dos grupos de WhatsApp + responsáveis padrão (módulo 9, 9.1; 28/12/2026).
-- Tabelas novas nascem FECHADAS para a chave pública (Art. 26). Nada aqui muda status, datas ou cadastro do dossiê.

-- 1) Grupo de conversa -> obra (codigo_obra vale para todos os dossiês da obra)
create table if not exists public.obra_conversa_grupos (
  grupo_jid     text primary key,
  grupo_nome    text not null,
  codigo_obra   text not null,
  lido_ate      timestamptz not null default '-infinity',  -- até que cópia (copiada_em) o Claude Duet já leu
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now()
);

-- 2) Acontecimentos
create table if not exists public.obra_historico_conversa (
  id            bigint generated always as identity primary key,
  codigo_obra   text not null,
  data          date not null,
  categoria     text not null check (categoria in ('marco','material','engenharia','documentacao','instalacao','acesso','financeiro','problema')),
  texto         text not null check (length(texto) between 20 and 400),
  quem          text,
  grupo_jid     text not null references public.obra_conversa_grupos(grupo_jid),
  msg_ids       text[] not null check (cardinality(msg_ids) > 0),  -- verti_historico.mensagens.msg_id
  chave         text not null unique,
  criado_em     timestamptz not null default now(),
  oculto_em     timestamptz,
  oculto_por    text,
  oculto_motivo text
);
create index if not exists idx_obra_historico_conversa_obra on public.obra_historico_conversa (codigo_obra, data desc);
create index if not exists idx_obra_historico_conversa_grupo on public.obra_historico_conversa (grupo_jid);

alter table public.obra_conversa_grupos enable row level security;
alter table public.obra_historico_conversa enable row level security;
revoke all on public.obra_conversa_grupos, public.obra_historico_conversa from anon, authenticated;
grant select on public.obra_conversa_grupos, public.obra_historico_conversa to authenticated;
drop policy if exists ler_usuario_ativo on public.obra_conversa_grupos;
create policy ler_usuario_ativo on public.obra_conversa_grupos for select to authenticated using (public.vp_usuario_ativo());
drop policy if exists ler_usuario_ativo on public.obra_historico_conversa;
create policy ler_usuario_ativo on public.obra_historico_conversa for select to authenticated using (public.vp_usuario_ativo());

-- 3) Ocultar / voltar a mostrar (único jeito de alterar pela tela; nada é apagado)
create or replace function public.obra_historico_ocultar(p_id bigint, p_ocultar boolean default true, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.vp_usuario_ativo() then raise exception 'sem permissão'; end if;
  update public.obra_historico_conversa
     set oculto_em     = case when p_ocultar then now() end,
         oculto_por    = case when p_ocultar then public.vp_email() end,
         oculto_motivo = case when p_ocultar then nullif(trim(p_motivo), '') end
   where id = p_id;
  if not found then raise exception 'item não encontrado'; end if;
end $$;
revoke execute on function public.obra_historico_ocultar(bigint, boolean, text) from public, anon;
grant execute on function public.obra_historico_ocultar(bigint, boolean, text) to authenticated, service_role;

-- 4) Gravação (só o servidor). A obra vem do vínculo do grupo e a data vem das mensagens: nenhuma das duas é aceita de fora.
create or replace function public.obra_historico_registrar(p_itens jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  it jsonb; g public.obra_conversa_grupos; ids text[]; achadas int; dia date; txt text;
  novos int := 0; repetidos int := 0; recusados jsonb := '[]'::jsonb; n int;
begin
  for it in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    txt := trim(it->>'texto');
    select * into g from public.obra_conversa_grupos where grupo_jid = it->>'grupo_jid' and ativo;
    if not found then
      recusados := recusados || jsonb_build_object('texto', txt, 'motivo', 'grupo sem vínculo com obra'); continue;
    end if;
    select coalesce(array_agg(distinct v order by v), '{}') into ids
      from jsonb_array_elements_text(coalesce(it->'msg_ids', '[]'::jsonb)) v;
    select count(*), min((m.enviada_em at time zone 'America/Sao_Paulo')::date) into achadas, dia
      from verti_historico.mensagens m
     where m.msg_id = any(ids) and m.grupo_jid = g.grupo_jid and not m.da_verti;
    if cardinality(ids) = 0 or achadas <> cardinality(ids) then
      recusados := recusados || jsonb_build_object('texto', txt, 'motivo', 'mensagem de origem inválida'); continue;
    end if;
    if txt is null or length(txt) not between 20 and 400 then
      recusados := recusados || jsonb_build_object('texto', txt, 'motivo', 'texto fora do tamanho'); continue;
    end if;
    -- e-mail, link, CPF, telefone e valor em reais não entram no histórico
    if txt ~* '([a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}|https?://|R\$|\d{3}\.\d{3}\.\d{3}-\d{2}|\d{4,5}-\d{4}|\d{10,13})' then
      recusados := recusados || jsonb_build_object('texto', txt, 'motivo', 'dado sensível no texto'); continue;
    end if;
    if coalesce(it->>'categoria','') not in ('marco','material','engenharia','documentacao','instalacao','acesso','financeiro','problema') then
      recusados := recusados || jsonb_build_object('texto', txt, 'motivo', 'categoria inválida'); continue;
    end if;
    insert into public.obra_historico_conversa (codigo_obra, data, categoria, texto, quem, grupo_jid, msg_ids, chave)
    values (g.codigo_obra, dia, it->>'categoria', txt, nullif(left(trim(it->>'quem'), 80), ''), g.grupo_jid, ids,
            md5(g.grupo_jid || '|' || (it->>'categoria') || '|' || array_to_string(ids, ',')))
    on conflict (chave) do nothing;
    get diagnostics n = row_count;
    if n = 1 then novos := novos + 1; else repetidos := repetidos + 1; end if;
  end loop;
  return jsonb_build_object('novos', novos, 'repetidos', repetidos, 'recusados', recusados);
end $$;

create or replace function public.obra_historico_marcar_lido(p_grupo_jid text, p_ate timestamptz)
returns void language sql security definer set search_path = public as $$
  update public.obra_conversa_grupos set lido_ate = greatest(lido_ate, p_ate) where grupo_jid = p_grupo_jid
$$;

-- O que ainda não foi lido, por grupo (rotina diária do Duet). "ate" volta para obra_historico_marcar_lido.
create or replace function public.obra_historico_pendentes()
returns table (grupo_jid text, grupo_nome text, codigo_obra text, msg_ids text[], ate timestamptz)
language sql stable security definer set search_path = public as $$
  select g.grupo_jid, g.grupo_nome, g.codigo_obra, array_agg(m.msg_id order by m.enviada_em), max(m.copiada_em)
    from public.obra_conversa_grupos g
    join verti_historico.mensagens m on m.grupo_jid = g.grupo_jid and m.copiada_em > g.lido_ate and not m.da_verti
   where g.ativo
   group by g.grupo_jid
   order by g.codigo_obra
$$;
revoke execute on function public.obra_historico_registrar(jsonb), public.obra_historico_marcar_lido(text, timestamptz), public.obra_historico_pendentes() from public, anon, authenticated;
grant execute on function public.obra_historico_registrar(jsonb), public.obra_historico_marcar_lido(text, timestamptz), public.obra_historico_pendentes() to service_role;

-- 5) Vínculos conferidos em 28/12/2026. O grupo da Engevik fica de fora (obra a confirmar).
insert into public.obra_conversa_grupos (grupo_jid, grupo_nome, codigo_obra)
select g.jid, g.nome, v.codigo
  from (values
    ('(INTERNO) ALVORADA','VPNI-OB0026'), ('(INTERNO) Cinemas Paris','VPNI-OB0003'), ('(INTERNO) GOL LINHAS AEREAS','VPNI-OB0038'),
    ('(INTERNO) JOAO PUTIM','VPNI-OB0004'), ('(INTERNO) MURANO','VPNI-OB0037'), ('(INTERNO) PRIVILEGIO','VPNI-OB0012'),
    ('(INTERNO) PROJ. 510 REALENGO','VPNI-OB0047'), ('(INTERNO) PROJ. AKAI','VPNI-0955'), ('(INTERNO) PROJ. PERSPECTIVA','VPNI-OB0049'),
    ('(INTERNO) PROJETO ASCENTY SUMARE','VPNI-OB0050'), ('(INTERNO) PROJETO QUASETUDO','VPNI-OB0024'),
    ('(INTERNO) SANSO EMPREEDIMENTOS','VPNI-OB0006'), ('(INTERNO) SUPERMERCADO CATANDUVA','VPNI-OB0014'),
    ('(INTERNO) TH DANTAS JOSE MENDES','VPNI-OB0036'), ('(INTERNO) TH DANTAS RUA TRABALHO','VPNI-OB0001'),
    ('(INTERNO) UNIQUE HOSPITAL SC','VPNI-OB0015'), ('(INTERNO) URBAN','VPNI-OB0013'), ('(Interno) Vip Gales','VPNI-OB0035'),
    ('(Interno) Vip Goiabeiras','VPNI-OB0017'), ('Interno (Panco)','VPNI-OB0019'), ('Modernização - Aeroporto Curitiba','VPNI-OB0048')
  ) v(nome, codigo)
  join verti_historico.grupos g on g.nome = v.nome
on conflict (grupo_jid) do nothing;

-- 6) Responsáveis padrão por área: preenche só o que está vazio; dossiê novo já nasce preenchido.
create table if not exists public.obra_responsavel_padrao (
  etapa text primary key check (etapa in ('comercial','engenharia','financeiro','juridico','rh','instalacao')),
  responsavel text not null
);
alter table public.obra_responsavel_padrao enable row level security;
revoke all on public.obra_responsavel_padrao from anon, authenticated;
grant select on public.obra_responsavel_padrao to authenticated;
drop policy if exists ler_usuario_ativo on public.obra_responsavel_padrao;
create policy ler_usuario_ativo on public.obra_responsavel_padrao for select to authenticated using (public.vp_usuario_ativo());
insert into public.obra_responsavel_padrao values
  ('comercial','Regiane Rocha'), ('engenharia','Gustavo Azevedo'), ('financeiro','Juliana Anderson'),
  ('juridico','Cleiton Domingos'), ('rh','Karla Silva'), ('instalacao','Mauricio Araujo')
on conflict (etapa) do nothing;

-- A produção já tem a restrição única (dossier_id, etapa), criada fora das migrations. Banco montado do repositório não tem:
-- cria só onde faltar. Se houver linha repetida, a criação falha e a migration para (não se apaga nada sozinho).
do $$ begin
  if not exists (select 1 from pg_index i
                  where i.indrelid = 'public.dossier_responsaveis'::regclass and i.indisunique
                    and (select array_agg(a.attname::text order by a.attname) from pg_attribute a
                          where a.attrelid = i.indrelid and a.attnum = any(i.indkey)) = array['dossier_id','etapa']) then
    alter table public.dossier_responsaveis add constraint dossier_responsaveis_dossier_id_etapa_key unique (dossier_id, etapa);
  end if;
end $$;

create or replace function public.obra_preencher_responsaveis(p_dossier_id text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.dossier_responsaveis as r (id, dossier_id, etapa, responsavel, assigned_at, notes)
  select 'RESP-' || d.id || '-' || p.etapa, d.id, p.etapa, p.responsavel, now(), 'Preenchido pelo padrão da área'
    from public.dossier_obra d cross join public.obra_responsavel_padrao p
   where p_dossier_id is null or d.id = p_dossier_id
  on conflict (dossier_id, etapa) do update
     set responsavel = excluded.responsavel, assigned_at = excluded.assigned_at, notes = excluded.notes
   where coalesce(trim(r.responsavel), '') = '';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.obra_preencher_responsaveis(text) from public, anon, authenticated;
grant execute on function public.obra_preencher_responsaveis(text) to service_role;

create or replace function public.trg_dossier_obra_responsaveis() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.obra_preencher_responsaveis(new.id);
  return new;
exception when others then
  raise warning 'responsaveis padrao nao preenchidos para %: %', new.id, sqlerrm;  -- nunca impede criar a obra
  return new;
end $$;
revoke execute on function public.trg_dossier_obra_responsaveis() from public, anon, authenticated;
drop trigger if exists trg_dossier_obra_responsaveis on public.dossier_obra;
create trigger trg_dossier_obra_responsaveis after insert on public.dossier_obra
  for each row execute function public.trg_dossier_obra_responsaveis();

select public.obra_preencher_responsaveis();

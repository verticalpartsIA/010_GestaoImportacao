-- Checklist de obra personalizável (módulo 9, Acompanhamento de Obra): modelos reutilizáveis + cópia POR ELEVADOR da obra + "não se aplica".
-- A lista antiga (acompanhamento_obra_itens com dossier_id nulo) e os links existentes NÃO mudam.

-- 1) Modelos (fechados à chave pública; gravação só pela função acomp_modelo_salvar)
create table public.acompanhamento_obra_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) > 0),
  ativo boolean not null default true,
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
create table public.acompanhamento_obra_modelo_itens (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid not null references public.acompanhamento_obra_modelos(id) on delete cascade,
  ordem integer not null,
  texto text not null check (length(btrim(texto)) > 0),
  peso numeric not null default 1 check (peso > 0)
);
create index acompanhamento_obra_modelo_itens_modelo on public.acompanhamento_obra_modelo_itens (modelo_id, ordem);
alter table public.acompanhamento_obra_modelos enable row level security;
alter table public.acompanhamento_obra_modelo_itens enable row level security;
revoke all on public.acompanhamento_obra_modelos, public.acompanhamento_obra_modelo_itens from anon;
create policy acomp_modelos_ler on public.acompanhamento_obra_modelos for select to authenticated using (public.vp_usuario_ativo());
create policy acomp_modelo_itens_ler on public.acompanhamento_obra_modelo_itens for select to authenticated using (public.vp_usuario_ativo());

-- 2) Cópia por obra e "não se aplica"
alter table public.acompanhamento_obra_itens
  add column dossier_id text references public.dossier_obra(id),
  add column equipamento_id text references public.equipamentos_obra(id),
  add column incluido_por text,
  add column incluido_motivo text;
create index acompanhamento_obra_itens_dossier on public.acompanhamento_obra_itens (dossier_id) where dossier_id is not null;
alter table public.acompanhamento_obra_status
  add column aplica boolean not null default true,
  add column na_motivo text,
  add column na_por text,
  add column na_em timestamptz;

-- Tarefa só nasce/muda pelas funções abaixo (o navegador só lê).
drop policy if exists "allow_all_acomp_obra_itens_ins" on public.acompanhamento_obra_itens;
drop policy if exists "allow_all_acomp_obra_itens_upd" on public.acompanhamento_obra_itens;

-- 3) Guarda da lista (SECURITY INVOKER de propósito: dentro das funções definer current_user é o dono)
create or replace function public.acompanhamento_obra_status_guarda() returns trigger
language plpgsql set search_path to 'public' as $$
declare v_dossie text;
begin
  select dossier_id into v_dossie from acompanhamento_obra_itens where id = new.item_id;
  if v_dossie is not null and v_dossie <> new.dossier_id then
    raise exception 'Esta tarefa é de outra obra.' using errcode = '23514';
  end if;
  if current_user in ('anon', 'authenticated') then
    if (tg_op = 'INSERT' and new.aplica is not true)
       or (tg_op = 'UPDATE' and (new.aplica is distinct from old.aplica or new.na_motivo is distinct from old.na_motivo
                                 or new.na_por is distinct from old.na_por or new.na_em is distinct from old.na_em)) then
      raise exception 'Só dá para mudar "Aplica / Não se aplica" pelo checklist da obra.' using errcode = '42501';
    end if;
  end if;
  if new.flegado and not new.aplica then
    raise exception 'Esta tarefa não se aplica a esta obra.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_acompanhamento_obra_status_guarda
  before insert or update on public.acompanhamento_obra_status
  for each row execute function public.acompanhamento_obra_status_guarda();

create or replace function public._acomp_exigir_checklist() returns void
language plpgsql stable set search_path to 'public' as $$
begin
  if not (public.vp_usuario_ativo() and public.vp_tem_capacidade('instalacao', 'montar_checklist')) then
    raise exception 'Você não tem a permissão "Montar checklist".' using errcode = '42501';
  end if;
end $$;

-- 4) Criar/editar modelo (itens substituídos de uma vez; obras já criadas têm cópia própria e não mudam)
create or replace function public.acomp_modelo_salvar(p_id uuid, p_nome text, p_ativo boolean, p_itens jsonb) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid := p_id;
begin
  perform public._acomp_exigir_checklist();
  if coalesce(btrim(p_nome), '') = '' then raise exception 'Informe o nome do modelo.'; end if;
  if coalesce(jsonb_array_length(p_itens), 0) = 0 then raise exception 'O modelo precisa de ao menos 1 tarefa.'; end if;
  if v_id is null then
    insert into acompanhamento_obra_modelos (nome, ativo, criado_por, atualizado_por)
    values (btrim(p_nome), coalesce(p_ativo, true), public.vp_email(), public.vp_email()) returning id into v_id;
  else
    update acompanhamento_obra_modelos set nome = btrim(p_nome), ativo = coalesce(p_ativo, ativo),
           atualizado_por = public.vp_email(), atualizado_em = now() where id = v_id;
    if not found then raise exception 'Modelo não encontrado.'; end if;
    delete from acompanhamento_obra_modelo_itens where modelo_id = v_id;
  end if;
  insert into acompanhamento_obra_modelo_itens (modelo_id, ordem, texto, peso)
  select v_id, t.n, btrim(t.item->>'texto'), (t.item->>'peso')::numeric
    from jsonb_array_elements(p_itens) with ordinality as t(item, n);
  return v_id;
end $$;

-- 5) Aplicar na obra as tarefas marcadas de um modelo (seleção única). Só enquanto a obra não tem nenhum envio.
--    Cada elevador ganha as suas cópias; as tarefas não marcadas nascem como "não se aplica".
create or replace function public.acomp_obra_aplicar_modelo(p_dossier_id text, p_modelo_id uuid, p_ordens integer[]) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_tipo text; v_eq text; v_n integer := 0;
begin
  perform public._acomp_exigir_checklist();
  select coalesce(equip_type, 'elevador') into v_tipo from dossier_obra where id = p_dossier_id for update;
  if not found then raise exception 'Obra não encontrada.'; end if;
  if not exists (select 1 from acompanhamento_obra_modelos where id = p_modelo_id and ativo) then
    raise exception 'Modelo não encontrado ou desativado.';
  end if;
  if not exists (select 1 from acompanhamento_obra_modelo_itens where modelo_id = p_modelo_id and ordem = any(p_ordens)) then
    raise exception 'Marque ao menos 1 tarefa.';
  end if;
  if exists (select 1 from acompanhamento_obra_status where dossier_id = p_dossier_id and (flegado or desflegado_em is not null))
     or exists (select 1 from acompanhamento_obra_lancamentos where dossier_id = p_dossier_id) then
    raise exception 'Esta obra já tem envios: não dá para trocar o checklist. Marque "Não se aplica" ou inclua tarefas.';
  end if;
  delete from acompanhamento_obra_status where dossier_id = p_dossier_id;
  delete from acompanhamento_obra_itens where dossier_id = p_dossier_id;
  for v_eq in
    select id from equipamentos_obra where dossier_id = p_dossier_id
    union all
    select null where not exists (select 1 from equipamentos_obra where dossier_id = p_dossier_id)
  loop
    perform public._acomp_copiar(p_dossier_id, v_eq, i.ordem, i.texto, i.peso, v_tipo, i.ordem = any(p_ordens))
       from acompanhamento_obra_modelo_itens i where i.modelo_id = p_modelo_id order by i.ordem;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Uma tarefa de um elevador (cópia + linha de status). Uso interno das funções acima e abaixo.
create or replace function public._acomp_copiar(p_dossier_id text, p_equipamento_id text, p_ordem integer, p_texto text, p_peso numeric,
                                                p_tipo text, p_aplica boolean, p_motivo text default null) returns uuid
language plpgsql set search_path to 'public' as $$
declare v_id uuid;
begin
  insert into acompanhamento_obra_itens (tipo_equipamento, ordem, texto, peso, dossier_id, equipamento_id, incluido_por, incluido_motivo)
  values (p_tipo, p_ordem, p_texto, p_peso, p_dossier_id, p_equipamento_id, public.vp_email(), p_motivo) returning id into v_id;
  insert into acompanhamento_obra_status (dossier_id, item_id, flegado, aplica) values (p_dossier_id, v_id, false, p_aplica);
  return v_id;
end $$;

-- Elevador incluído na obra depois: recebe a mesma seleção de outro elevador da obra.
create or replace function public.acomp_obra_incluir_equipamento(p_dossier_id text, p_equipamento_id text) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_ref text; v_n integer;
begin
  perform public._acomp_exigir_checklist();
  perform 1 from dossier_obra where id = p_dossier_id for update;
  if not exists (select 1 from equipamentos_obra where id = p_equipamento_id and dossier_id = p_dossier_id) then
    raise exception 'Equipamento não é desta obra.';
  end if;
  if exists (select 1 from acompanhamento_obra_itens where equipamento_id = p_equipamento_id) then
    raise exception 'Este equipamento já tem checklist.';
  end if;
  select equipamento_id into v_ref from acompanhamento_obra_itens
   where dossier_id = p_dossier_id and equipamento_id is not null order by equipamento_id limit 1;
  if v_ref is null then raise exception 'Nenhum equipamento da obra tem checklist para copiar.'; end if;
  select count(public._acomp_copiar(p_dossier_id, p_equipamento_id, i.ordem, i.texto, i.peso, i.tipo_equipamento, s.aplica)) into v_n
    from acompanhamento_obra_itens i join acompanhamento_obra_status s on s.item_id = i.id and s.dossier_id = i.dossier_id
   where i.dossier_id = p_dossier_id and i.equipamento_id = v_ref;
  return v_n;
end $$;

-- Excluir equipamento: sem tarefa feita, o checklist dele sai junto; com tarefa feita, recusa.
create or replace function public.equipamento_obra_checklist_excluir() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from acompanhamento_obra_status s join acompanhamento_obra_itens i on i.id = s.item_id
              where i.equipamento_id = old.id and (s.flegado or s.desflegado_em is not null)) then
    raise exception 'Este equipamento já tem tarefas enviadas no checklist da obra e não pode ser excluído.' using errcode = '23503';
  end if;
  delete from acompanhamento_obra_status where item_id in (select id from acompanhamento_obra_itens where equipamento_id = old.id);
  delete from acompanhamento_obra_itens where equipamento_id = old.id;
  return old;
end $$;
create trigger trg_equipamento_obra_checklist_excluir
  before delete on public.equipamentos_obra
  for each row execute function public.equipamento_obra_checklist_excluir();

create or replace function public._acomp_obra_iniciada(p_dossier_id text) returns boolean
language sql stable set search_path to 'public' as $$
  select exists (select 1 from acompanhamento_obra_status where dossier_id = p_dossier_id and flegado)
      or exists (select 1 from acompanhamento_obra_lancamentos where dossier_id = p_dossier_id)
$$;

-- 6) Aplica / Não se aplica (num elevador, ou a mesma tarefa em todos; tarefa já feita nunca muda)
create or replace function public.acomp_obra_definir_aplica(p_dossier_id text, p_item_id uuid, p_aplica boolean, p_motivo text, p_todos boolean default false) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_flegado boolean; v_texto text; v_n integer;
begin
  perform public._acomp_exigir_checklist();
  perform 1 from dossier_obra where id = p_dossier_id for update;
  select s.flegado, i.texto into v_flegado, v_texto
    from acompanhamento_obra_status s join acompanhamento_obra_itens i on i.id = s.item_id
   where s.dossier_id = p_dossier_id and s.item_id = p_item_id;
  if not found then raise exception 'Tarefa não encontrada nesta obra.'; end if;
  if v_flegado and not p_todos then raise exception 'Tarefa já feita não muda.'; end if;
  if public._acomp_obra_iniciada(p_dossier_id) and length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'A obra já começou: informe o motivo (pelo menos 5 letras).';
  end if;
  update acompanhamento_obra_status s
     set aplica = p_aplica, na_motivo = nullif(btrim(coalesce(p_motivo, '')), ''), na_por = public.vp_email(), na_em = now()
    from acompanhamento_obra_itens i
   where i.id = s.item_id and s.dossier_id = p_dossier_id and not s.flegado and s.aplica is distinct from p_aplica
     and (s.item_id = p_item_id or (p_todos and i.texto = v_texto));
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- 7) Incluir tarefa extra nesta obra (num elevador; sem informar, em todos)
create or replace function public.acomp_obra_incluir_tarefa(p_dossier_id text, p_texto text, p_peso numeric, p_motivo text, p_equipamento_id text default null) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_tipo text; v_ordem integer; v_n integer;
begin
  perform public._acomp_exigir_checklist();
  select coalesce(equip_type, 'elevador') into v_tipo from dossier_obra where id = p_dossier_id for update;
  if not found then raise exception 'Obra não encontrada.'; end if;
  if coalesce(btrim(p_texto), '') = '' then raise exception 'Escreva a tarefa.'; end if;
  if coalesce(p_peso, 0) <= 0 then raise exception 'O peso precisa ser maior que zero.'; end if;
  if not exists (select 1 from acompanhamento_obra_status where dossier_id = p_dossier_id) then
    raise exception 'Aplique um modelo na obra antes de incluir tarefas.';
  end if;
  if public._acomp_obra_iniciada(p_dossier_id) and length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'A obra já começou: informe o motivo (pelo menos 5 letras).';
  end if;
  select coalesce(max(i.ordem), 0) + 1 into v_ordem
    from acompanhamento_obra_status s join acompanhamento_obra_itens i on i.id = s.item_id where s.dossier_id = p_dossier_id;
  select count(public._acomp_copiar(p_dossier_id, e.equipamento_id, v_ordem, btrim(p_texto), p_peso, v_tipo, true,
                                    nullif(btrim(coalesce(p_motivo, '')), ''))) into v_n
    from (select distinct i.equipamento_id from acompanhamento_obra_status s join acompanhamento_obra_itens i on i.id = s.item_id
           where s.dossier_id = p_dossier_id and (p_equipamento_id is null or i.equipamento_id = p_equipamento_id)) e;
  if v_n = 0 then raise exception 'Equipamento sem checklist nesta obra.'; end if;
  return v_n;
end $$;

revoke all on function public._acomp_exigir_checklist(), public._acomp_obra_iniciada(text),
  public._acomp_copiar(text, text, integer, text, numeric, text, boolean, text), public.equipamento_obra_checklist_excluir() from public, anon, authenticated;
revoke all on function public.acomp_modelo_salvar(uuid, text, boolean, jsonb), public.acomp_obra_aplicar_modelo(text, uuid, integer[]),
  public.acomp_obra_incluir_equipamento(text, text), public.acomp_obra_definir_aplica(text, uuid, boolean, text, boolean),
  public.acomp_obra_incluir_tarefa(text, text, numeric, text, text) from public, anon;
grant execute on function public.acomp_modelo_salvar(uuid, text, boolean, jsonb), public.acomp_obra_aplicar_modelo(text, uuid, integer[]),
  public.acomp_obra_incluir_equipamento(text, text), public.acomp_obra_definir_aplica(text, uuid, boolean, text, boolean),
  public.acomp_obra_incluir_tarefa(text, text, numeric, text, text) to authenticated;

-- 8) Página pública do montador: devolve "aplica" e se a tarefa é da obra (resto igual)
create or replace function public.public_diario_obter(p_token text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare l acompanhamento_obra_links%rowtype; d dossier_obra%rowtype;
begin
  if coalesce(length(p_token), 0) < 8 then return null; end if;
  select * into l from acompanhamento_obra_links where token = p_token;
  if not found then return null; end if;
  select * into d from dossier_obra where id = l.dossier_id;
  return jsonb_build_object(
    'link', jsonb_build_object('dossier_id', l.dossier_id),
    'dossier', case when d.id is null then null else
      jsonb_build_object('id', d.id, 'client_name', d.client_name, 'building_name', d.building_name) end,
    'status', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'dossier_id', s.dossier_id, 'item_id', s.item_id, 'flegado', s.flegado, 'aplica', s.aplica,
               'flegado_em', s.flegado_em, 'concluido_em', s.concluido_em, 'fotos', s.fotos, 'observacao', s.observacao,
               'acompanhamento_obra_itens', case when it.id is null then null else
                 jsonb_build_object('id', it.id, 'texto', it.texto, 'ordem', it.ordem, 'peso', it.peso, 'dossier_id', it.dossier_id, 'equipamento_id', it.equipamento_id) end))
        from acompanhamento_obra_status s left join acompanhamento_obra_itens it on it.id = s.item_id
       where s.dossier_id = l.dossier_id), '[]'::jsonb),
    'lancamentos', '[]'::jsonb,
    'equipamentos', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'numero_serie', e.numero_serie, 'tipo', e.tipo, 'descricao', e.descricao) order by e.id)
        from equipamentos_obra e where e.dossier_id = l.dossier_id), '[]'::jsonb));
end $function$;

-- 9) Aviso "obra sem envio": conta as tarefas aplicáveis DA OBRA (antes comparava com o total global de tarefas)
create or replace function public.obras_alertar_sem_envio(simular boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_lista jsonb; v_n int := 0; r record;
begin
  create temp table if not exists _obras_sem_envio (dossier text, contrato text, instalador text, ref date, uteis int) on commit drop;
  delete from _obras_sem_envio;
  insert into _obras_sem_envio
  select d, c.numero_documento, c.contratada_nome, ref.dia,
         (select count(*) from generate_series(ref.dia + 1, v_hoje, interval '1 day') g where extract(isodow from g) < 6)::int
    from public.contratos_instalador c
    cross join lateral unnest(c.dossier_ids) d
    cross join lateral (
      select coalesce((select max(s.flegado_em) at time zone 'America/Sao_Paulo' from public.acompanhamento_obra_status s where s.dossier_id = d),
                      c.signed_at at time zone 'America/Sao_Paulo')::date as dia) ref
   where c.status = 'assinado' and c.signed_at is not null
     and (not exists (select 1 from public.acompanhamento_obra_status s where s.dossier_id = d)
          or exists (select 1 from public.acompanhamento_obra_status s where s.dossier_id = d and s.aplica and not s.flegado));
  delete from _obras_sem_envio where uteis < 2;
  select count(*) into v_n from _obras_sem_envio;
  if simular then
    return jsonb_build_object('obras', v_n, 'lista', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from _obras_sem_envio t));
  end if;
  for r in select * from _obras_sem_envio loop
    insert into public.alertas (id, level, title, sub, module, resolved, rota)
    values ('obra-sem-envio-' || r.dossier || '-' || to_char(r.ref, 'YYYYMMDD'), 'warning',
            'Obra ' || r.dossier || ' sem envio do checklist há ' || r.uteis || ' dias úteis',
            r.instalador || ' · contrato ' || r.contrato || ' · último envio em ' || to_char(r.ref, 'DD/MM/YYYY'),
            'Engenharia', false, '/engenharia/dossier-obra/' || r.dossier || '/acompanhamento-obra')
    on conflict (id) do nothing;
  end loop;
  -- resolve avisos de obras que voltaram a enviar (ou concluíram)
  update public.alertas a set resolved = true
   where starts_with(a.id, 'obra-sem-envio-') and not a.resolved
     and not exists (select 1 from _obras_sem_envio t where a.id = 'obra-sem-envio-' || t.dossier || '-' || to_char(t.ref, 'YYYYMMDD'));
  return jsonb_build_object('obras', v_n);
end $$;
revoke all on function public.obras_alertar_sem_envio(boolean) from public, anon, authenticated;

-- 10) Modelos iniciais
with m as (insert into public.acompanhamento_obra_modelos (nome, criado_por) values ('Instalação de elevador', 'sistema') returning id)
insert into public.acompanhamento_obra_modelo_itens (modelo_id, ordem, texto, peso)
select m.id, i.ordem, i.texto, i.peso from m, public.acompanhamento_obra_itens i
 where i.tipo_equipamento = 'elevador' and i.dossier_id is null;

with m as (insert into public.acompanhamento_obra_modelos (nome, criado_por) values ('Troca de quadro de comando', 'sistema') returning id)
insert into public.acompanhamento_obra_modelo_itens (modelo_id, ordem, texto, peso)
select m.id, t.n, t.texto, 1 from m, unnest(array[
  'Remoção do quadro antigo',
  'Instalação do quadro de comando novo',
  'Troca da fiação da máquina',
  'Troca da fiação dos freios das máquinas',
  'Troca da fiação do limitador de velocidade',
  'Troca do cabo de manobra',
  'Troca da caixa de inspeção do topo da cabina',
  'Troca da fiação dos contatos de porta',
  'Troca da fiação do operador de portas',
  'Troca da fiação da barreira',
  'Troca da barreira',
  'Troca da fiação dos sensores',
  'Troca dos sensores',
  'Troca da fiação de iluminação',
  'Troca da iluminação',
  'Troca da fiação da botoeira da cabina',
  'Troca da botoeira da cabina',
  'Troca da fiação do ventilador',
  'Troca do ventilador',
  'Troca da fiação de portas',
  'Troca da fiação do display',
  'Troca dos displays + botões',
  'Troca da fiação da polia tensora',
  'Troca da fiação dos micros dos amortecedores',
  'Troca do operador de portas',
  'Troca das folhas de porta',
  'Testes e parametrização'
]) with ordinality as t(texto, n);

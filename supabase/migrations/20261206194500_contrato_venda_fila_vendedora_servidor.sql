-- Contrato de Venda — fila da VerticalParts no SERVIDOR (issue vpsistema#89, 06/12/2026; "Confirmo" do Gelson sobre este SQL).
-- ADITIVA: não mexe em public_cvs_* nem no Contrato do Instalador. O front (documento-signatarios-store.js › garantirFilaVenda,
-- chamado por CVSendModal) já cria as 3 linhas antes de enviar; aqui o servidor passa a (1) criar o que faltar quando o contrato
-- nasce ou vira 'enviado' e (2) NÃO deixar o contrato virar 'assinado' sem as 3 linhas existirem (fail-safe) — só para contratos criados
-- a partir do corte abaixo (contratos anteriores mantêm a regra de antes, senão ficariam presos sem as 3 linhas).
-- Fila: Representante Legal da Vendedora (Diego) + Testemunha 1 (Juliana) + Testemunha 2 (Regiane), todos juntos, token próprio.

-- quantos dos 3 papéis fixos da VerticalParts ainda não existem no contrato
create or replace function public._cv_fila_vendedora_faltantes(p_contrato text) returns integer
language sql stable security definer set search_path = public as $$
  select 3 - (select count(distinct lower(btrim(papel))) from documento_signatarios
               where documento_tipo = 'contrato_venda' and documento_id = p_contrato
                 and lower(btrim(papel)) in ('representante legal da vendedora', 'testemunha 1', 'testemunha 2'))::int
$$;

-- cria o que falta (idempotente; nunca barra o envio)
create or replace function public._cv_fila_vendedora_criar(p_contrato text) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select * from (values
      (1, 'Representante Legal da Vendedora', 'Diego Yutaka Maeno', 'diego@verticalparts.com.br'),
      (2, 'Testemunha 1', 'Juliana da Silva Anderson', 'juliana@verticalparts.com.br'),
      (3, 'Testemunha 2', 'Regiane Vilas Boas da Rocha', 'regiane.rocha@verticalparts.com.br')) v(ordem, papel, nome, email)
  loop
    if not exists (select 1 from documento_signatarios where documento_tipo = 'contrato_venda' and documento_id = p_contrato
                      and lower(btrim(papel)) = lower(r.papel)) then
      insert into documento_signatarios (documento_tipo, documento_id, papel, nome, email, ordem, token, status)
      values ('contrato_venda', p_contrato, r.papel, r.nome, r.email, r.ordem, replace(gen_random_uuid()::text, '-', ''), 'pendente');
    end if;
  end loop;
exception when others then raise warning '[_cv_fila_vendedora_criar] %', sqlerrm;
end $$;

create or replace function public.trg_cv_fila_vendedora() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- spec #89: a fila nasce com o contrato (INSERT de contrato já pronto) e, por garantia, ao virar 'enviado'.
  -- 'em_preenchimento' (rascunho do assistente, sem número/doc) não cria fila.
  if tg_op = 'INSERT' then
    if new.status is distinct from 'em_preenchimento' then perform public._cv_fila_vendedora_criar(new.id); end if;
  elsif new.status = 'enviado' and old.status is distinct from 'enviado' then perform public._cv_fila_vendedora_criar(new.id); end if;
  return new;
end $$;
drop trigger if exists trg_cv_fila_vendedora on public.contratos_venda_equipamentos;
create trigger trg_cv_fila_vendedora after insert or update of status on public.contratos_venda_equipamentos
  for each row execute function public.trg_cv_fila_vendedora();

-- regra de antes (sócios/jurídico + "deve assinar") + exigência da fila, só para contratos criados a partir do corte
create or replace function public._cv_pendentes(p_contrato text) returns integer
language sql stable security definer set search_path = public as $$
  select (select count(*) from contrato_venda_signatarios where contrato_venda_id = p_contrato and status <> 'assinado')::int
       + (select count(*) from documento_signatarios where documento_tipo = 'contrato_venda' and documento_id = p_contrato and status <> 'assinado')::int
       + coalesce((select public._cv_fila_vendedora_faltantes(p_contrato)
                    from contratos_venda_equipamentos c where c.id = p_contrato and c.criado_em >= timestamptz '2026-12-06 19:40:00+00'), 0)
$$;

revoke execute on function public._cv_fila_vendedora_faltantes(text), public._cv_fila_vendedora_criar(text), public.trg_cv_fila_vendedora()
  from public, anon, authenticated;

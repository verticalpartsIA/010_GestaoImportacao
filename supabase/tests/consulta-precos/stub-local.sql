-- Banco mínimo só para testar a migration da Consulta de Preços num Postgres LOCAL. Nunca rode isto em produção.
create role anon; create role authenticated; create role service_role bypassrls;
create table perfis(id uuid primary key default gen_random_uuid(), email text, nome text, nivel text, ativo boolean default true);
create table alcadas_capacidade(id uuid default gen_random_uuid(), perfil_id uuid, modulo text, capacidade text, concedido_por text, concedido_em timestamptz, unique(perfil_id,modulo,capacidade));
create table crm_vendas(codigo_pedido bigint primary key, numero_pedido text, etapa text, cancelado boolean default false, devolvido boolean default false, pendente boolean default false, data_venda date, codigo_cliente bigint, vendedor_codigo bigint, valor_total numeric, fora_motivo text);
create table crm_venda_itens(codigo_pedido bigint, seq int, codigo_produto bigint, codigo text, descricao text, quantidade numeric, valor_total numeric);
create table crm_clientes(codigo bigint primary key, nome text, uf text);
create table crm_vendedores(codigo bigint primary key, nome text, email text);
create table importacao_varejo_fornecedor(codigo text, fornecedor_nome text, preco_unitario numeric, data_pedido date);
create function vp_email() returns text language sql stable as $$ select current_setting('t.email', true) $$;
create function vp_usuario_ativo() returns boolean language sql stable security definer as $$ select exists(select 1 from perfis where email=vp_email() and ativo) $$;
create function vp_tem_capacidade(m text, c text) returns boolean language sql stable security definer as $$ select exists(select 1 from perfis p where p.email=vp_email() and p.ativo and (p.nivel='Administrador' or exists(select 1 from alcadas_capacidade a where a.perfil_id=p.id and a.modulo=m and a.capacidade=c))) $$;
insert into perfis(email,nome,nivel) values ('vend@x','V','Usuário'),('dir@x','D','Usuário'),('fora@x','F','Usuário');
insert into alcadas_capacidade(perfil_id,modulo,capacidade) select id,'formularios','ver' from perfis where email='vend@x';

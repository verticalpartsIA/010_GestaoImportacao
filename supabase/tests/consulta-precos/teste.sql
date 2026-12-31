-- Testes da Consulta de Preços num Postgres LOCAL: stub-local.sql, depois as migrations 20261231090000, 20261231093000 e 20261231110000, depois este arquivo.
-- Dados inventados. Qualquer falha vira erro. Nunca rode isto em produção.
create function espera(p_nome text, p_ok boolean) returns void language plpgsql as $$ begin
  if p_ok is not true then raise exception 'FALHOU: %', p_nome; end if; raise notice 'ok: %', p_nome; end $$;
create function linhas(f jsonb, c bigint default null) returns table (o bigint, l jsonb) language sql as $$
  select o, l from jsonb_array_elements(consulta_precos_buscar(f, c)->'linhas') with ordinality z(l, o) $$;

insert into crm_clientes values (1,'Alfa Elevadores','SP'),(2,'Beta São João','RJ'),(3,'Gama','MG'),(4,'Nunca Comprou Ltda','SP');
insert into crm_vendedores values (7,'Vendedor Sete',null),(8,'Vendedor Oito',null);
insert into consulta_precos_acessos values ('dir@x');
insert into importacao_varejo_fornecedor values ('VPER-172','Fornecedor Y',12.5,'2026-05-01'),('VPER-1720','',0,null);
insert into crm_vendas(codigo_pedido, etapa, devolvido, pendente, data_venda, codigo_cliente, vendedor_codigo, fora_motivo) values
  (100,'70',false,false,'2026-01-01',1,8,null), (101,'70',true,false,'2026-02-01',3,8,null),
  (200,'80',false,false,'2026-11-01',3,8,null), (201,'80',false,false,'2026-12-01',1,8,null), (202,'10',false,false,'2026-12-01',2,8,null), (203,'50',false,false,'2026-12-01',2,8,'entrega');
insert into crm_venda_itens values (200,1,50,'EL-B','Elevador de Carga - 1000 - 6 - 15 - MRL - 1 Porta',1,1),(201,1,10,'VPER-172','Roldana de Degrau',5,1),
  (202,1,50,'EL-B','Elevador de Carga - 1000 - 6 - 15 - MRL - 1 Porta',1,1),(203,1,50,'EL-B','Elevador de Carga - 1000 - 6 - 15 - MRL - 1 Porta',1,1);
insert into consulta_precos_produtos(codigo_produto,codigo,descricao,preco) values (10,'VPER-172','Roldana de Degrau',50),(11,'VPER-1720','Roldana Grande',60),(12,'PLACA-1','Placa de Comando',900),(13,'PLACA-2','Placa Lisa',0);

select consulta_precos_gravar_notas(array[1,2,3,4,5,6,7,8,9]::bigint[], '[
 {"nf_id":1,"seq":1,"numero":"00000001","emissao":"2025-03-01","cfop":"6.101","papel":"venda","codigo_pedido":90,"codigo_cliente":1,"cliente":"ALFA","vendedor_codigo":7,"codigo_produto":10,"codigo":"VPER-172","descricao":"Roldana de Degrau","unidade":"PC","quantidade":10,"valor_produto":900,"ipi":90},
 {"nf_id":2,"seq":1,"numero":"00000002","emissao":"2026-01-10","cfop":"6.101","papel":"venda","codigo_pedido":100,"codigo_cliente":1,"cliente":"ALFA","codigo_produto":10,"codigo":"VPER-172","descricao":"Roldana de Degrau","unidade":"PC","quantidade":2,"valor_produto":100,"ipi":10},
 {"nf_id":2,"seq":2,"numero":"00000002","emissao":"2026-01-10","cfop":"6.101","papel":"venda","codigo_pedido":100,"codigo_cliente":1,"cliente":"ALFA","codigo_produto":10,"codigo":"VPER-172","descricao":"Roldana de Degrau","unidade":"PC","quantidade":2,"valor_produto":140,"ipi":14},
 {"nf_id":3,"seq":1,"numero":"3","emissao":"2024-01-10","cfop":"5.102","papel":"venda","codigo_cliente":2,"cliente":"BETA","vendedor_codigo":7,"codigo_produto":10,"codigo":"VPER-172","descricao":"Roldana de Degrau","unidade":"PC","quantidade":1,"valor_produto":80,"ipi":0},
 {"nf_id":4,"seq":1,"numero":"4","emissao":"2026-02-10","cfop":"5.102","papel":"venda","codigo_pedido":101,"codigo_cliente":3,"cliente":"GAMA","codigo_produto":10,"codigo":"VPER-172","descricao":"Roldana de Degrau","quantidade":1,"valor_produto":999,"ipi":0},
 {"nf_id":5,"seq":1,"numero":"5","emissao":"2026-06-17","cfop":"6.922","papel":"faturamento","codigo_cliente":2,"cliente":"BETA","codigo_produto":40,"codigo":"EL-A","descricao":"Elevador de Passageiros - 600 - 6 - 15,5 - MRL - 1 Porta","quantidade":1,"valor_produto":200000,"ipi":0},
 {"nf_id":6,"seq":1,"numero":"6","emissao":"2026-09-25","cfop":"6.117","papel":"entrega","codigo_cliente":2,"cliente":"BETA","codigo_produto":40,"codigo":"EL-A","descricao":"Elevador de Passageiros - 600 - 6 - 15,5 - MRL - 1 Porta","quantidade":1,"valor_produto":210000,"ipi":0},
 {"nf_id":7,"seq":1,"numero":"7","emissao":"2026-03-01","cfop":"5.117","papel":"entrega","codigo_cliente":1,"cliente":"ALFA","codigo_produto":41,"codigo":"EL-C","descricao":"Elevador de Passageiros - 600 - 16 - 45 - MR - 1 Porta","quantidade":1,"valor_produto":300000,"ipi":0},
 {"nf_id":8,"seq":1,"numero":"8","emissao":"2026-03-01","cfop":"5.101","papel":"venda","codigo_cliente":1,"cliente":"ALFA","codigo_produto":42,"codigo":"ES-1","descricao":"Escada Rolante - 35º - 1000mm  4500mm","quantidade":1,"valor_produto":150000,"ipi":0},
 {"nf_id":9,"seq":1,"numero":"9","emissao":"2026-03-01","cfop":"5.101","papel":"venda","codigo_cliente":1,"cliente":"ALFA","codigo_produto":11,"codigo":"VPER-1720","descricao":"Roldana Grande","quantidade":1,"valor_produto":70,"ipi":0}
]');

-- acesso
select set_config('t.email','fora@x',false);
select espera('sem alçada não tem acesso', consulta_precos_acesso() is null);
do $$ begin perform consulta_precos_buscar('{"termos":["roldana"]}'); raise exception 'FALHOU: sem acesso buscou'; exception when insufficient_privilege then raise notice 'ok: sem acesso não busca'; end $$;
do $$ begin perform * from consulta_precos_clientes('alfa'); raise exception 'FALHOU: sem acesso viu clientes'; exception when insufficient_privilege then raise notice 'ok: sem acesso não vê clientes'; end $$;
select set_config('t.email','vend@x',false);
select espera('quem tem Formulários entrou como vendedor', consulta_precos_acesso() = 'vendedor');
do $$ begin perform * from consulta_precos_custos(array['VPER-172']); raise exception 'FALHOU: vendedor viu custo'; exception when insufficient_privilege then raise notice 'ok: vendedor não vê custo'; end $$;

-- antes da carga completa não afirma nada
select espera('sem carga completa responde sem_carga', consulta_precos_buscar('{"termos":["roldana"]}')->>'situacao' = 'sem_carga');
insert into consulta_precos_sync(terminado_em, ok, completa) values (now(), true, true);

-- lista
select espera('ordem do maior para o menor preço', (select array_agg(l->>'cliente' order by o) from linhas('{"codigo":"VPER-172"}')) = array['Beta São João','Alfa Elevadores','Alfa Elevadores']);
select espera('cliente escolhido vai na primeira linha', (select l->>'cliente' from linhas('{"codigo":"vper 172"}', 1) where o = 1) = 'Alfa Elevadores');
select espera('só a compra mais recente; dois preços na mesma nota viram duas linhas, sem média',
  (select jsonb_agg(jsonb_build_array(l->'preco', l->'ipi', l->'quantidade', l->'nf', l->'data') order by o) from linhas('{"codigo":"VPER-172"}', 1) where l->>'cliente' = 'Alfa Elevadores')
    = '[[70.00, 7.00, 2.0000, "2", "2026-01-10"], [50.00, 5.00, 2.0000, "2", "2026-01-10"]]'::jsonb);
select espera('vendedor vem do pedido quando a nota não diz', (select l->>'vendedor' from linhas('{"codigo":"VPER-172"}', 1) where o = 1) = 'Vendedor Oito');
select espera('pedido novo sem nota é avisado na linha com preço', (select l->>'pedido_em' from linhas('{"codigo":"VPER-172"}', 1) where o = 1) = '2026-12-01');
select espera('venda devolvida fica fora', not exists (select 1 from linhas('{"codigo":"VPER-172"}') where l->>'cliente' = 'Gama'));
select espera('código exato não traz código parecido', (consulta_precos_buscar('{"codigo":"VPER-172","termos":["vper","172"]}')->>'total')::int = 3);
select espera('busca por nome sem acento traz os dois produtos', (consulta_precos_buscar('{"termos":["roldana"]}')->>'total')::int = 4);
select espera('a resposta nunca traz custo nem fornecedor', consulta_precos_buscar('{"termos":["roldana"]}')::text !~* 'custo|fornecedor|12\.5');

-- equipamentos
select espera('6 paradas não traz o de 16', (select array_agg(l->>'codigo' order by o) from linhas('{"tipo":"elevador","termos":[],"m2":[6,6]}')) = array['EL-A','EL-B']);
select espera('faturamento e entrega contam uma vez, com o preço da primeira nota', (select (l->>'preco')::numeric from linhas('{"tipo":"elevador","termos":[],"m2":[6,6]}') where o = 1) = 200000);
select espera('entrega sem faturamento conta', (consulta_precos_buscar('{"tipo":"elevador","termos":[],"m2":[16,16]}')->>'total')::int = 1);
select espera('vendido sem nota aparece sem preço', (select l->>'preco' is null and l->>'pedido_em' = '2026-11-01' and l->>'cliente' = 'Gama' from linhas('{"tipo":"elevador","termos":[],"m2":[6,6]}') where o = 2));
select espera('proposta (etapa 10) e pedido só de entrega não contam', not exists (select 1 from linhas('{"tipo":"elevador","termos":[],"m1":[900,1100]}') where l->>'cliente' = 'Beta São João'));
select espera('escada por inclinação', (consulta_precos_buscar('{"tipo":"escada","termos":[],"m1":[35,35],"m3":[4050,4950]}')->>'total')::int = 1);

-- nunca vendido e não existe
select espera('no cadastro e sem venda', consulta_precos_buscar('{"termos":["placa"]}')->>'situacao' = 'nunca_vendido');
select espera('preço de cadastro zerado vira vazio', consulta_precos_buscar('{"termos":["placa"]}')#>'{cadastro,1,preco}' = 'null'::jsonb and (consulta_precos_buscar('{"termos":["placa"]}')#>>'{cadastro,0,preco}')::numeric = 900);
select espera('fora do cadastro', consulta_precos_buscar('{"termos":["foguete"]}')->>'situacao' = 'nao_existe');
select espera('caractere especial não vira curinga', consulta_precos_buscar('{"termos":["%", "foguete_"]}')->>'situacao' = 'nao_existe');
do $$ begin perform consulta_precos_buscar('{}'); raise exception 'FALHOU: busca vazia'; exception when invalid_parameter_value then raise notice 'ok: busca vazia é recusada'; end $$;

-- clientes, custo e regravação
select espera('cliente achado sem acento, também o que nunca comprou', (select count(*) from consulta_precos_clientes('sao joao')) = 1 and (select count(*) from consulta_precos_clientes('nunca')) = 1);
select set_config('t.email','dir@x',false);
select espera('lista restrita vê custo, e sem registro volta vazio', (select fornecedor = 'Fornecedor Y' and custo = 12.5 from consulta_precos_custos(array['VPER-172'])) and (select fornecedor is null and custo is null from consulta_precos_custos(array['VPER-1720'])));
select consulta_precos_gravar_notas(array[3]::bigint[], '[]');
select espera('nota cancelada depois some da consulta', (consulta_precos_buscar('{"codigo":"VPER-172"}')->>'total')::int = 2);
set role authenticated;
do $$ begin perform 1 from consulta_precos_itens; raise exception 'FALHOU: tabela aberta'; exception when insufficient_privilege then raise notice 'ok: tabela fechada para a tela'; end $$;
do $$ begin perform consulta_precos_gravar_notas(array[1]::bigint[], '[]'); raise exception 'FALHOU: tela gravou'; exception when insufficient_privilege then raise notice 'ok: tela não grava'; end $$;
reset role; set role anon;
do $$ begin perform consulta_precos_acesso(); raise exception 'FALHOU: anônimo chamou'; exception when insufficient_privilege then raise notice 'ok: anônimo não chama'; end $$;
reset role;

-- medidas em formatos antigos e incompletos
select espera('graus por extenso', (consulta_precos_tipo(d), consulta_precos_medida(d,1), consulta_precos_medida(d,2), consulta_precos_medida(d,3)) = ('escada',35,800,4877))
  from (values ('ESCADA ROLANTE COMERCIAL - 35 GRAUS - 800MM - 4877MM')) x(d);
select espera('elevador com nota entre parênteses', (consulta_precos_tipo(d), consulta_precos_medida(d,1), consulta_precos_medida(d,2), consulta_precos_medida(d,3)) = ('elevador',2000,4,12))
  from (values ('Elevador de Carga-CMR-FREIGHT-2000-4 (OPOSTAS)-12')) x(d);
select espera('escada só com a largura', consulta_precos_tipo(d) = 'escada' and consulta_precos_medida(d,1) is null and consulta_precos_medida(d,2) = 600 and consulta_precos_medida(d,3) is null)
  from (values ('ESCADA ROLANTE MARCA S9300 COM DEGRAUS DE 600 MM')) x(d);
select espera('escada de mão e peça não são equipamento', consulta_precos_tipo('ESCADA ALUMINIO 5 DEGRAUS') is null and consulta_precos_tipo('Corrimão de Escada Rolante - 35 graus') is null);

-- duas notas no mesmo dia
select set_config('t.email','vend@x',false);
select consulta_precos_gravar_notas(array[20,21,22]::bigint[], '[
 {"nf_id":20,"seq":1,"numero":"020","emissao":"2026-11-27","cfop":"5.102","papel":"venda","codigo_cliente":4,"cliente":"NC","codigo_produto":60,"codigo":"DP-1","descricao":"Peça dois preços","quantidade":5,"valor_produto":1750},
 {"nf_id":21,"seq":1,"numero":"021","emissao":"2026-11-27","cfop":"5.102","papel":"venda","codigo_cliente":4,"cliente":"NC","codigo_produto":60,"codigo":"DP-1","descricao":"Peça dois preços","quantidade":10,"valor_produto":4039.80},
 {"nf_id":22,"seq":1,"numero":"022","emissao":"2026-11-27","cfop":"5.102","papel":"venda","codigo_cliente":4,"cliente":"NC","codigo_produto":60,"codigo":"DP-1","descricao":"Peça dois preços","quantidade":3,"valor_produto":1211.95}
]');
select espera('duas notas no mesmo dia: cada preço numa linha, e diferença de centavo não separa',
  (select jsonb_agg(jsonb_build_array(l->'preco', l->'quantidade', l->'nf') order by o) from linhas('{"codigo":"DP-1"}')) = '[[403.98, 13.0000, "21, 22"], [350.00, 5.0000, "20"]]'::jsonb);

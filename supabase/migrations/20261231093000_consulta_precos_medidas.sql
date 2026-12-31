-- Consulta de Preços (4.7): reconhece também os equipamentos escritos em formatos antigos ("35 GRAUS - 800MM - 4877MM", "2000-4 (OPOSTAS)-12")
-- e os que não trazem todas as medidas ("Escada Rolante Comercial"). Achado na primeira leitura das notas, 31/12/2026.
-- Aplicada em 31/12/2026 com o "Confirmo" do Gelson (Art. 14).
-- Desfazer: recriar consulta_precos_tipo e consulta_precos_medida como em 20261231090000 e repetir os dois updates do fim.
create or replace function public.consulta_precos_tipo(d text) returns text
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select case
    when d ~* '^\s*elevador\y' then 'elevador'
    when d ~* '^\s*escadas?\s+rolantes?\y' then 'escada'
    when d ~* '^\s*esteiras?\s+rolantes?\y' then 'esteira'
  end;
$$;
-- Elevador: 1 kg, 2 paradas, 3 percurso em m. Escada e esteira: 1 graus, 2 largura e 3 desnível em mm. Medida que falta fica nula.
create or replace function public.consulta_precos_medida(d text, n int) returns numeric
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select replace(case
    when public.consulta_precos_tipo(d) is null then null
    when public.consulta_precos_tipo(d) = 'elevador' then
      (regexp_match(d, '^\s*elevador\y\D*(\d+)\s*[-–—]\s*(\d+)\s*(?:\([^)]*\))?\s*[-–—]\s*(\d+(?:[.,]\d+)?)', 'i'))[n]
    when n = 1 then (regexp_match(d, '\y(\d{1,2})\s*(?:[°º]|o\y|graus\y)', 'i'))[1]
    when n = 2 then (regexp_match(d, '\y(\d{3,4})\s*mm', 'i'))[1]
    when n = 3 then (regexp_match(d, '\y\d{3,4}\s*mm\D*(\d{3,5})\s*mm', 'i'))[1]
  end, ',', '.')::numeric;
$$;
-- As colunas calculadas só mudam quando a linha é gravada de novo.
update public.consulta_precos_itens set descricao = descricao
  where (tipo, m1, m2, m3) is distinct from (public.consulta_precos_tipo(descricao), public.consulta_precos_medida(descricao, 1), public.consulta_precos_medida(descricao, 2), public.consulta_precos_medida(descricao, 3));
update public.consulta_precos_produtos set descricao = descricao
  where (tipo, m1, m2, m3) is distinct from (public.consulta_precos_tipo(descricao), public.consulta_precos_medida(descricao, 1), public.consulta_precos_medida(descricao, 2), public.consulta_precos_medida(descricao, 3));

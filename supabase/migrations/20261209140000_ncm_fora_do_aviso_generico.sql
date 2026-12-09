-- 09/12/2026 (revisão do PR #1505): as tarefas do gate de NCM (validacao_ncm / revisao_ncm) têm avisos próprios
-- (ncm_avisar, governados por ncm_config.avisos_whatsapp e pela lista de destinatários). O gatilho genérico
-- decisoes_alertar_aprovadores() as avisava também, sem olhar o interruptor. Aqui ele passa a ignorar esses dois tipos.
do $$
declare def text;
begin
  select pg_get_functiondef('public.decisoes_alertar_aprovadores()'::regprocedure) into def;
  if position('validacao_ncm' in def) = 0 then
    def := replace(def,
      E'if new.tipo = ''contratacao_mao_obra_ceo'' then return new; end if;',
      E'if new.tipo = ''contratacao_mao_obra_ceo'' then return new; end if;\n    if new.tipo in (''validacao_ncm'', ''revisao_ncm'') then return new; end if;');
    if position('validacao_ncm' in def) = 0 then
      raise exception 'trecho esperado não encontrado em decisoes_alertar_aprovadores()';
    end if;
    execute def;
  end if;
end $$;

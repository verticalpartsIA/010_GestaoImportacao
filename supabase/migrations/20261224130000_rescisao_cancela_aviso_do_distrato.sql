-- Rescisão unilateral: o aviso de um distrato ainda na fila usa o id do DISTRATO, não o do contrato,
-- e sairia pedindo assinatura de um documento já expirado. Cancela junto.
create or replace function public.trg_ci_rescisao_cancela_aviso_distrato() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update eventos_outbox set status = 'falha', ultimo_erro = 'contrato rescindido'
   where status = 'pendente'
     and entidade->>'id' in (select id::text from contratos_instalador_distratos where contrato_id = new.id);
  return new;
end $$;
revoke execute on function public.trg_ci_rescisao_cancela_aviso_distrato() from public, anon, authenticated;
drop trigger if exists trg_ci_rescisao_aviso_distrato on public.contratos_instalador;
create trigger trg_ci_rescisao_aviso_distrato after update of status on public.contratos_instalador
  for each row when (new.status = 'rescindido' and old.status is distinct from 'rescindido')
  execute function public.trg_ci_rescisao_cancela_aviso_distrato();

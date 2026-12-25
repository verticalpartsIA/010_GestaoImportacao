-- Sequência do Contrato de Venda: signatário do comprador acrescentado DEPOIS de a Vendedora ser liberada.
-- Na hora de assinar, confere de novo se o lado do comprador está completo (antes só olhava a liberação já dada).

create or replace function public.trg_cv_seq_fora_da_vez() returns trigger language plpgsql security definer set search_path = public as $$
declare c contratos_venda_equipamentos%rowtype;
begin
  if not public._cv_papel_vendedora(new.papel) then return new; end if;
  select * into c from contratos_venda_equipamentos where id = new.documento_id and assinatura_sequencial;
  if not found then return new; end if;
  if new.liberada_em is null or not public._cv_comprador_completo(c) then
    raise exception 'Ainda não é a sua vez de assinar este contrato.';
  end if;
  return new;
end $$;
revoke execute on function public.trg_cv_seq_fora_da_vez() from public, anon, authenticated;

-- CRM › Leads: o "Responsável" passa a ser escolhido em lista (T005, docs/modulos/02_crm.md).
-- leads.owner (texto) continua com o nome; owner_email identifica a pessoa.
-- Desfazer: drop function public.crm_leads_vendedores(); alter table public.leads drop column owner_email;

alter table public.leads add column if not exists owner_email text;

-- crm_vendedores só deixa o vendedor ler a própria linha; a lista precisa de nome e e-mail de todos.
create or replace function public.crm_leads_vendedores() returns table (nome text, email text)
language sql stable security definer set search_path = public as $$
  select v.nome, lower(v.email)
    from public.crm_vendedores v
   where public.vp_usuario_ativo()
     and coalesce(v.email, '') <> ''
     and lower(v.email) <> 'comercial@verticalparts.com.br'   -- "Setor Comercial" não é uma pessoa
   order by v.nome;
$$;
revoke all on function public.crm_leads_vendedores() from public, anon;
grant execute on function public.crm_leads_vendedores() to authenticated;

-- Liga os leads atuais só quando o nome bate inteiro (sem diferenciar maiúsculas). Os demais ficam para a tela.
update public.leads l
   set owner_email = lower(v.email)
  from public.crm_vendedores v
 where l.owner_email is null and l.excluido_em is null
   and coalesce(v.email, '') <> ''
   and lower(trim(l.owner)) = lower(trim(v.nome));

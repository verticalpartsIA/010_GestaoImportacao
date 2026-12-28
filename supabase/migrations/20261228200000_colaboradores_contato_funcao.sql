-- Empresas Instaladoras › Planilha: e-mail, WhatsApp e Função por pessoa.
-- ATENÇÃO: só aplicar com "Confirmo" do Gelson. parceiros_colaboradores hoje está aberta à chave pública (#571),
-- então estes dois contatos pessoais ficam tão expostos quanto o CPF que já está nela.
alter table public.parceiros_colaboradores
  add column if not exists email text,
  add column if not exists whatsapp text,
  add column if not exists funcao text;

alter table public.parceiros_colaboradores
  drop constraint if exists parceiros_colaboradores_funcao_check;
alter table public.parceiros_colaboradores
  add constraint parceiros_colaboradores_funcao_check
  check (funcao is null or funcao in ('Proprietário', 'Montador', 'Ajudante'));

notify pgrst, 'reload schema';

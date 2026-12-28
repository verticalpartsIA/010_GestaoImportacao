-- Contrato padrão: duas publicações feitas a partir da mesma versão não podem entrar as duas (28/12/2026).
-- versao_base = a versão sobre a qual a pessoa editou (0 = ainda não havia). O índice único recusa a segunda na própria gravação.
alter table public.contrato_padrao_versoes add column if not exists versao_base bigint not null default 0;
create unique index if not exists contrato_padrao_versoes_base on public.contrato_padrao_versoes (documento, versao_base);

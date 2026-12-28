-- usuarios: ninguém grava com a chave pública (o app só lê esta tabela). #571
-- Desfazer: create policy escrita_anon on public.usuarios for insert with check (true);
--           create policy update_anon on public.usuarios for update using (true) with check (true);
drop policy if exists escrita_anon on public.usuarios;
drop policy if exists update_anon on public.usuarios;

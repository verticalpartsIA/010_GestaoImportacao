-- Inbox (#571): e-mails e anexos só para usuário ativo do sistema.
drop policy if exists emails_projeto_all_anon on public.emails_projeto;
drop policy if exists emails_projeto_all_authenticated on public.emails_projeto;
create policy emails_projeto_usuario_ativo on public.emails_projeto
  for all to authenticated using (public.vp_usuario_ativo()) with check (public.vp_usuario_ativo());

drop policy if exists emails_anexos_auth_all on storage.objects;
create policy emails_anexos_auth_all on storage.objects
  for all to authenticated
  using (bucket_id = 'emails-anexos' and public.vp_usuario_ativo())
  with check (bucket_id = 'emails-anexos' and public.vp_usuario_ativo());

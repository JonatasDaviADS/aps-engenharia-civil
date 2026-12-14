-- 06-grant-service-role.sql
-- Por que existe: a Edge Function usa o papel service_role.
-- service_role ignora o RLS (quais linhas), mas AINDA PRECISA do GRANT (acesso à tabela).
-- Sem isto a função falhava com: permission denied for table perfis (42501).

grant select, insert, update, delete on public.perfis to service_role;
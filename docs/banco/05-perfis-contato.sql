-- 05-perfis-contato.sql 
-- Cria campos de contato em perfis (todos opcionais)
-- "if not exits": se o campo já existir, não dá erro (pode rodar 1 vezes)
alter table public.perfis 
    add column if not exists email text, -- email o cliente 
    add column if not exists telefone text; -- telefone opcional

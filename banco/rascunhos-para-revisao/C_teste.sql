-- Teste por papel do rascunho C (compra da assessora). Rode SO num banco de teste, depois do C_compra_da_equipe.sql.
-- Monta familias de mentira, testa como assessora, casal e outra familia, e desfaz tudo no fim (rollback).
-- Esperado na ultima linha: 24 de 24 ok.
\set ON_ERROR_STOP off
\set ON_ERROR_ROLLBACK on
\pset footer off
begin;
insert into produto.familias (id, nome, exemplo) values
  ('f1000000-0000-4e0e-8000-000000000001', 'Familia Brechas (teste)', true),
  ('f1000000-0000-4e0e-8000-000000000002', 'Outra familia (teste)', true);
insert into produto.envelopes (id, familia_id, nome, regra, limite_mes, casa) values
  ('e1000000-0000-4e0e-8000-0000000000a1', 'f1000000-0000-4e0e-8000-000000000001', 'Limite do casal', 'mensal', 3000, false),
  ('e1000000-0000-4e0e-8000-0000000000c1', 'f1000000-0000-4e0e-8000-000000000001', 'Casa', 'mensal', 2000, true),
  ('e1000000-0000-4e0e-8000-0000000000f9', 'f1000000-0000-4e0e-8000-000000000002', 'Geral', 'mensal', 1000, false);
insert into produto.membros (id, familia_id, user_id, papel, nome, envelope_id) values
  ('d1000000-0000-4e0e-8000-0000000000a1', 'f1000000-0000-4e0e-8000-000000000001', 'a1000000-0000-4e0e-8000-0000000000a1', 'casal', 'Adulto', 'e1000000-0000-4e0e-8000-0000000000a1'),
  ('d1000000-0000-4e0e-8000-0000000000e1', 'f1000000-0000-4e0e-8000-000000000001', 'a1000000-0000-4e0e-8000-0000000000e1', 'equipe', 'Assessora', null),
  ('d1000000-0000-4e0e-8000-0000000000f9', 'f1000000-0000-4e0e-8000-000000000002', 'a1000000-0000-4e0e-8000-0000000000f9', 'casal', 'Estranho', 'e1000000-0000-4e0e-8000-0000000000f9');
insert into produto.lancamentos (id, familia_id, envelope_id, valor, data, descricao, autor) values
  ('b1000000-0000-4e0e-8000-0000000000a1', 'f1000000-0000-4e0e-8000-000000000001', 'e1000000-0000-4e0e-8000-0000000000a1', 900, current_date, 'presente secreto do casal', 'a1000000-0000-4e0e-8000-0000000000a1'),
  ('b1000000-0000-4e0e-8000-0000000000c1', 'f1000000-0000-4e0e-8000-000000000001', 'e1000000-0000-4e0e-8000-0000000000c1', 150, current_date, 'mercado do casal', 'a1000000-0000-4e0e-8000-0000000000a1'),
  ('b1000000-0000-4e0e-8000-0000000000f9', 'f1000000-0000-4e0e-8000-000000000002', 'e1000000-0000-4e0e-8000-0000000000f9', 77, current_date, 'gasto de outra familia', 'a1000000-0000-4e0e-8000-0000000000f9');
insert into produto.feiras (id, familia_id, semana, data, loja, feita_por) values
  ('c1000000-0000-4e0e-8000-000000000001', 'f1000000-0000-4e0e-8000-000000000001', date_trunc('week', current_date)::date, current_date, 'Mercadinho', 'a1000000-0000-4e0e-8000-0000000000a1');
insert into produto.config_familia (familia_id, chave, valor, atualizado_por) values
  ('f1000000-0000-4e0e-8000-000000000001', 'casa_folha', '{"Assessora": {"salario": 2500}}', 'a1000000-0000-4e0e-8000-0000000000a1');

set local role authenticated;
create function pg_temp.tenta(q text) returns text language plpgsql as $$
declare r text;
begin execute q into r; return coalesce(r, 'ok');
exception when others then return 'erro: ' || sqlerrm; end $$;
create function pg_temp.como(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $$;
create temp table placar (caso text, ok boolean, obtido text);
grant all on placar to authenticated;
\set F '''f1000000-0000-4e0e-8000-000000000001'''
\set E '''a1000000-0000-4e0e-8000-0000000000e1'''
\set A '''a1000000-0000-4e0e-8000-0000000000a1'''
\set X '''a1000000-0000-4e0e-8000-0000000000f9'''
set local role authenticated;
-- ===== como a assessora =====
select pg_temp.como(:E);
insert into placar select 'C1 anota compra da casa com valor e foto', r !~ '^erro', r from pg_temp.tenta(format($q$select produto.compra_da_equipe_anotar(%L, 45.9, 'Detergente', 'casa', %L, 'a2000000-0000-4e0e-8000-000000000001')->>'id'$q$, :F, :F || '/compra-1.jpg')) r;
insert into placar select 'C2 sem valor e recusado', r ~ 'valor', r from pg_temp.tenta(format($q$select produto.compra_da_equipe_anotar(%L, null, 'Sabao', 'casa')$q$, :F)) r;
insert into placar select 'C3 foto na pasta de outra familia e recusada', r ~ 'lugar errado', r from pg_temp.tenta(format($q$select produto.compra_da_equipe_anotar(%L, 10, 'Sabao', 'casa', 'f1000000-0000-4e0e-8000-000000000002/x.jpg')$q$, :F)) r;
insert into placar select 'C14 mesma compra 2 vezes (internet caiu) nao duplica', r = 'true', r from pg_temp.tenta(format($q$select produto.compra_da_equipe_anotar(%L, 45.9, 'Detergente', 'casa', null, 'a2000000-0000-4e0e-8000-000000000001')->>'repetido'$q$, :F)) r;
insert into placar select 'C4 minhas compras: so a dela, com o valor dela', r = '1|45.90|false', r from pg_temp.tenta(format($q$select json_array_length(x)||'|'||(x->0->>'valor')||'|'||(x->0->>'corrigido') from produto.minhas_compras_equipe(%L) x$q$, :F)) r;
insert into placar select 'C5 corrige o proprio valor', r !~ '^erro', r from pg_temp.tenta($q$select produto.compra_da_equipe_corrigir((select (x->0->>'id')::uuid from produto.minhas_compras_equipe('f1000000-0000-4e0e-8000-000000000001') x), 49.9)->>'ok'$q$) r;
insert into placar select 'C5b depois de corrigir aparece corrigido', r = '49.90|t', r from pg_temp.tenta(format($q$select (x->0->>'valor')||'|'||left(x->0->>'corrigido',1) from produto.minhas_compras_equipe(%L) x$q$, :F)) r;
insert into placar select 'C6 nao corrige compra do casal', r ~ 'so quem anotou', r from pg_temp.tenta($q$select produto.compra_da_equipe_corrigir('b1000000-0000-4e0e-8000-0000000000c1', 1)$q$) r;
insert into placar select 'C7 compra da feira liga na feira da semana', r !~ '^erro', r from pg_temp.tenta(format($q$select produto.compra_da_equipe_anotar(%L, 120, 'Feira do mercadinho', 'feira')->>'id'$q$, :F)) r;
insert into placar select 'C8 resumo da Casa sem o nome da compra do casal', r = 'f|t', r from pg_temp.tenta(format($q$select ((produto.casa_da_equipe(%L)::text ~ 'mercado do casal')::text::char)||'|'||((produto.casa_da_equipe(%L)::text ~ 'Detergente')::text::char)$q$, :F, :F)) r;
insert into placar select 'C8b resumo da Casa continua sem valor', r = 'f', r from pg_temp.tenta(format($q$select (produto.casa_da_equipe(%L)::text ~ '49\.9|45\.9|120')::text::char$q$, :F)) r;
insert into placar select 'C9 religar feira a gasto secreto do casal e recusado', r ~ '^erro', r from pg_temp.tenta($q$update produto.feiras set lancamento_id = 'b1000000-0000-4e0e-8000-0000000000a1' where id = 'c1000000-0000-4e0e-8000-000000000001' returning 'mudou'$q$) r;
insert into placar select 'C10 religar feira a gasto de outra familia e recusado', r ~ '^erro', r from pg_temp.tenta($q$update produto.feiras set lancamento_id = 'b1000000-0000-4e0e-8000-0000000000f9' where id = 'c1000000-0000-4e0e-8000-000000000001' returning 'mudou'$q$) r;
insert into placar select 'C10b trocar a nota da feira pra pasta de outra familia e recusado', r ~ '^erro', r from pg_temp.tenta($q$update produto.feiras set nota_caminho = 'f1000000-0000-4e0e-8000-000000000002/x.jpg' where id = 'c1000000-0000-4e0e-8000-000000000001' returning 'mudou'$q$) r;
insert into placar select 'C11 registro de uso com tipo inventado e recusado', r ~ '^erro', r from pg_temp.tenta(format($q$insert into produto.eventos (familia_id, tipo, segundos) values (%L, 'qualquer_coisa', 5) returning 'gravou'$q$, :F)) r;
insert into placar select 'C12 ela nao le o historico', r = '0', r from pg_temp.tenta('select count(*)::text from produto.lanc_historico') r;
insert into placar select 'C12b ela continua sem ler gastos', r = '0', r from pg_temp.tenta('select count(*)::text from produto.lancamentos') r;
-- ===== como o casal =====
select pg_temp.como(:A);
insert into placar select 'C15 casal ve o historico: quem, antes e depois', r = 'criou>mudou|45.90>49.90|assessora', r from pg_temp.tenta($q$select string_agg(h.acao, '>' order by h.id)||'|'||max(h.antes->>'valor')||'>'||max(h.depois->>'valor') filter (where h.acao='mudou')||'|'||case when bool_and(h.quem='a1000000-0000-4e0e-8000-0000000000e1') then 'assessora' else 'outro' end from produto.lanc_historico h join produto.lancamentos l on l.id = h.lancamento_id where l.descricao = 'Detergente'$q$) r;
insert into placar select 'C16 casal continua vendo as compras da Casa no resumo', r = 't', r from pg_temp.tenta(format($q$select (produto.casa_da_equipe(%L)::text ~ 'mercado do casal')::text::char$q$, :F)) r;
insert into placar select 'C16b feira ficou ligada a compra da assessora', r = 'Feira do mercadinho', r from pg_temp.tenta($q$select l.descricao from produto.feiras f join produto.lancamentos l on l.id = f.lancamento_id where f.id = 'c1000000-0000-4e0e-8000-000000000001'$q$) r;
insert into placar select 'C10c casal tambem nao liga feira a gasto de outra familia', r ~ '^erro', r from pg_temp.tenta($q$update produto.feiras set lancamento_id = 'b1000000-0000-4e0e-8000-0000000000f9' where id = 'c1000000-0000-4e0e-8000-000000000001' returning 'mudou'$q$) r;
-- ===== outra familia =====
select pg_temp.como(:X);
insert into placar select 'C17 outra familia nao ve as compras da assessora', r ~ '^erro', r from pg_temp.tenta(format($q$select produto.minhas_compras_equipe(%L)::text$q$, :F)) r;
insert into placar select 'C18 outra familia nao le o historico', r = '0', r from pg_temp.tenta($q$select count(*)::text from produto.lanc_historico where familia_id = 'f1000000-0000-4e0e-8000-000000000001'$q$) r;
-- ===== 7 dias depois =====
reset role;
update produto.lancamentos set criado_em = now() - interval '8 days' where descricao = 'Detergente';
set local role authenticated;
select pg_temp.como(:E);
insert into placar select 'C13 depois de 7 dias ela nao corrige mais', r ~ '7 dias', r from pg_temp.tenta($q$select produto.compra_da_equipe_corrigir((select (y->>'id')::uuid from json_array_elements(produto.minhas_compras_equipe('f1000000-0000-4e0e-8000-000000000001')) y where y->>'nome' = 'Detergente'), 1)$q$) r;
reset role;
\echo '== resultado =='
select case when ok then 'ok     ' else 'FALHOU ' end || caso || case when ok then '' else '  -> ' || obtido end from placar;
select count(*) filter (where ok) || ' de ' || count(*) || ' ok' from placar;
rollback;

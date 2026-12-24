-- RASCUNHO. NÃO APLICADO. Só aplicar com o "pode" do Romero.
-- Para que serve: o cofre de milhas grava em docs, painel = 'milhas', colecao = 'cofre', doc_id = 'saldos'.
-- Nenhuma tabela nova. O acesso é o mesmo do milheiro: Romero e Andreza (pode_mexer, de 27/11/2026).
--
-- Dúvida que este arquivo resolve: a criação da tabela docs (07/11/2026) só aceitava os painéis
-- 'parcelas', 'andreza', 'feira' e 'caixa'. O repositório não mostra quando 'milhas' entrou na lista.
-- Se o milheiro já salva na conta da família, a lista já foi aberta e NADA aqui precisa ser aplicado.
--
-- PASSO 1 (só leitura, não muda nada): ver a regra que vale hoje.
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'public.docs'::regclass and contype = 'c';
-- Se a linha do painel já tiver 'milhas', pare aqui.
--
-- PASSO 2 (só se faltar 'milhas'): abrir a lista. Confira o nome da regra no passo 1 antes de rodar.
-- Para voltar atrás: 2026-12-24-milhas-cofre-desfazer.sql

begin;
alter table public.docs drop constraint if exists docs_painel_check;
alter table public.docs add constraint docs_painel_check
  check (painel in ('parcelas', 'andreza', 'feira', 'caixa', 'milhas'));
commit;

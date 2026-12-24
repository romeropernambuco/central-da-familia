-- RASCUNHO. NÃO APLICADO. Só aplicar com o "pode" do Romero.
-- Conferido no banco real em 24/12/2026, só leitura:
--   a regra docs_painel_check aceita 'parcelas', 'andreza', 'feira', 'caixa', 'financas', 'areceber', 'assistentes'.
--   'milhas' NÃO está na lista, e não existe nenhuma linha com painel = 'milhas'.
--   Ou seja: hoje nem o milheiro salva na conta da família. Fica só em cada aparelho.
-- O que muda: 'milhas' entra na lista. Com isso salvam o milheiro (config/milheiros) e o cofre (cofre/saldos).
-- O que não muda: nenhuma tabela nova, nenhum painel sai da lista, e o acesso continua o de 27/11/2026
--   (pode_mexer: Romero tudo, Andreza 'andreza' e 'milhas', Jobson 'feira').
-- Antes de aplicar, rode de novo a leitura abaixo: se a lista tiver mudado, acrescente os painéis novos aqui.
--   select pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'public.docs'::regclass and conname = 'docs_painel_check';
-- Para voltar atrás: 2026-12-24-milhas-cofre-desfazer.sql

begin;
alter table public.docs drop constraint docs_painel_check;
alter table public.docs add constraint docs_painel_check
  check (painel in ('parcelas', 'andreza', 'feira', 'caixa', 'financas', 'areceber', 'assistentes', 'milhas'));
commit;

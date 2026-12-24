-- RASCUNHO. NÃO APLICADO. Desfaz 2026-12-24-milhas-cofre.sql. Só aplicar com o "pode" do Romero.
-- Volta a lista de painéis para a que valia em 24/12/2026.
-- Atenção: com linhas de painel = 'milhas' na tabela, o banco recusa a regra antiga. Por isso elas saem antes.
-- Isso tira o milheiro e o cofre da conta da família. Em cada aparelho eles continuam.
-- A versão apagada fica guardada em docs_historico.

begin;
delete from public.docs where painel = 'milhas';
alter table public.docs drop constraint docs_painel_check;
alter table public.docs add constraint docs_painel_check
  check (painel in ('parcelas', 'andreza', 'feira', 'caixa', 'financas', 'areceber', 'assistentes'));
commit;

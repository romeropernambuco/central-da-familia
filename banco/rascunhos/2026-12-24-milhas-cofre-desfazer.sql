-- RASCUNHO. NÃO APLICADO. Desfaz 2026-12-24-milhas-cofre.sql. Só aplicar com o "pode" do Romero.
-- Atenção: só rode se o passo 2 daquele arquivo tiver sido aplicado.
-- Com linhas de painel = 'milhas' na tabela, o banco recusa voltar a regra antiga. Por isso o passo A vem antes.
--
-- PASSO A (opcional): tirar só o cofre e manter o milheiro. A versão apagada fica em docs_historico.
--   delete from public.docs where painel = 'milhas' and colecao = 'cofre';
--
-- PASSO B: fechar a lista de novo. Isto também tira o milheiro da conta da família (ele continua em cada aparelho).
begin;
delete from public.docs where painel = 'milhas';
alter table public.docs drop constraint if exists docs_painel_check;
alter table public.docs add constraint docs_painel_check
  check (painel in ('parcelas', 'andreza', 'feira', 'caixa'));
commit;

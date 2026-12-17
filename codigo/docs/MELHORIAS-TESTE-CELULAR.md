# Melhorias do teste no celular (dez/2026)

Testes feitos no celular pela Camila Fernanda (pessoa da família). O app é usado 100% no celular: tudo é pensado para a tela pequena primeiro.
Autorização: Romero, repassada pelo Galdino em 15/12/2026.

## 15/12/2026

Feito:
1. Login voltava sempre para "Entrar": a busca da família ficou ambígua no banco (tabela reajuste_votos). Corrigido (commit 47ac77d).
2. O link do e-mail caía nas Parcelas: agora volta para /app/ (commit d310fa5).
3. Corrigir lançamento: a versão publicada não ligava o lápis à função do banco (corrigir_lancamento). Ligado. Dentro do Corrigir fica o "Apagar este lançamento".
4. "Quem pagou" já vem com quem está logado (dá para trocar).
5. "Pagou" fica à vista para todos: Pix, Espécie e os cartões. Antes era "Pix ou dinheiro" e só aparecia para quem tinha cartão.
   No cartão: "Em quantas vezes" de 1 a 12, com o vencimento do cadastro do cartão.
   Banco: coluna nova lancamentos.forma (pix | especie), migração 20261215160000.
6. Na lista de gastos aparece "Pix" ou "Espécie" ao lado do lançamento.
7. Botão "Desejo" no Anotar: leva para o "Quero…" da aba Desejos, já com o cursor no nome.

Ainda falta:
- Pessoa da família cadastrar o próprio cartão (com o dia que fecha e o que vence). Hoje a tela Cartões é só do casal.
- Pessoa da família anotar "Entrou dinheiro" (hoje só o casal).
- Depois de cada publicação, quem estava com o app aberto vê "Não foi possível abrir a Central agora" ao abrir uma tela nova (a peça antiga do app sumiu). "Tentar de novo" resolve. Melhorar: manter as peças da versão anterior por alguns dias ao publicar.

## Acesso da Camila nos testes
- 15/12/2026: Camila Fernanda passou de "pessoa" para "casal" (rodado pelo Galdino no SQL Editor), para testar Cartões, Guardado e "Entrou dinheiro".
- Ao fim dos testes, voltar: update produto.membros set papel = 'pessoa' where id = '5849fc09-73f2-46eb-b8a1-e72c3b456c46' and papel = 'casal';

## 15/12/2026 (noite)
8. Aba nova **Carteira** (no lugar de Cartões na barra do celular): duas partes, **Cartões** (com "Novo cartão": banco, titular, dia que fecha e dia que vence) e **Investimentos** (o Guardado, com "Nova aplicação" por banco). No menu do computador, Cartões e Guardado viraram a Carteira. Os endereços antigos (#/cartoes e #/guardado) continuam abrindo.
9. Depois de publicar, o app recarrega sozinho 1 vez quando falta um pedaço da versão velha (antes mostrava "Não foi possível abrir a Central agora").

Revisão geral no ar (15/12, conta do Galdino): Início, Gastos e entradas, Meu orçamento, Carteira (Cartões e Investimentos), Casa, Desejos, Planejamento, Projeção, Escritório, Família e ajustes e Privacidade abrem sem erro.
- A conferir: no Início, "Pode gastar hoje" e "Plano 2029" mostram "Não foi possível conferir" na família nova (sem limites e sem plano cadastrados). Provável falta de cadastro, não falha; melhorar o texto para "Ainda não combinado".

## Período de teste
- De 15/12/2026 (~17h) a 17/12/2026 (~17h): 48 horas, com Camila, Andreza e Felipe.
- No fim (17/12, decidido pelo Galdino): apagar tudo o que foi lançado como teste: lançamentos, cartões, aplicações (investimentos) e desejos com "TESTE".
  Antes de apagar: mostrar a lista ao Galdino e confirmar. Também: voltar a Camila para "pessoa" e decidir se Andreza e Felipe continuam na família.

## 16/12 — reclamações dos testadores
10. Saía sozinho do app: o acesso vence em 1 hora e, com o celular parado, a primeira leitura ao voltar ia com o acesso velho. O app desconectava a pessoa. Agora renova o acesso e repete a leitura; só desconecta se a renovação falhar.
10b. A aba Projeção (que lê o Caixa da Família) também renova a entrada do Caixa sozinha: não pede apelido e senha de novo à toa.
11. Login com e-mail e senha (pedido do Galdino): o link por e-mail fica só para o primeiro acesso e para "esqueci a senha". Depois do link, a pessoa cria a senha (8+ caracteres, letras e números). "Trocar a senha" em Família e ajustes. Só e-mails liberados criam conta (trava do banco continua).
12. Celular: margens menores (mais espaço para o nome do gasto), título da aba encolhe para caber, botões do Anotar numa linha só ("Entrou dinheiro", "Ler cupom com foto"), valor em dinheiro nunca se parte, campos em 16px (o iPhone parava de dar zoom sozinho). Nada foi escondido nem cortado.

## Depois do teste (decidido pelo Galdino em 17/12)
- Ligar o Caixa da Família aos gastos do dia a dia da Central (totais por mês, por forma e cartão, sem descrição).
- Só depois que o teste acabar e os lançamentos TESTE forem apagados: o Caixa já é alimentado de verdade e não pode ler dado de teste.
- Antes de começar: mostrar o plano, decidir o mês de início e o que fazer quando o gasto passar do previsto.

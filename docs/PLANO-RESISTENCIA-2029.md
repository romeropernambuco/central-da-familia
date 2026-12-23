# Plano: teste de resistência de 2029

23/12/2026. Todos os valores deste documento são de uma família inventada.

## O que a família ganha

O cartão "Rumo a 2029" já responde se a renda cobre o gasto. O bloco novo responde o que falta: **e se 2029 vier pior que o previsto, ainda dá?**

## O que aparece na tela

Em Planejamento, dentro do cartão "Rumo a 2029". Nada do que existe hoje sai ou muda.

À vista, só duas frases:

- "Cabe gastar até R$ 23.037 por mês em 2029, com margem de segurança."
- "Aguenta qualquer problema pequeno sozinho. Juros menores e inflação maior, juntos, derrubam: faltariam R$ 714 por mês."

Fechado, para quem tocar em "Testar 2029":

- Quatro controles: gasto, juros, inflação e meses de imóvel vazio.
- Gráfico "O patrimônio cresce ou encolhe com este gasto?", de 2029 a 2045.
- Três perguntas prontas: quanto cabe, que dupla derruba e qual a menor mudança que fecha a conta.
- De onde veio cada número, com a palavra "estimativa".

Se 2029 ainda não fecha, a segunda frase muda: mostra qual problema pesa mais, em vez de procurar duplas.

## Os quatro problemas pequenos

- Juros 1 ponto menores.
- Inflação 1 ponto maior.
- Cada imóvel alugado vazio 3 meses por ano.
- Gasto 5% maior.

## O que muda do protótipo para o app

O protótipo tinha conta própria. No app, tudo passa pelo motor que já calcula 2029. Lendo os dois, apareceram cinco diferenças:

1. **Margem de segurança.** O app usa a margem do Objetivo (10% no padrão) e o protótipo não usava. "Quanto cabe" passa a contar a margem. "Derruba" passa a significar que a margem inteira foi consumida, porque ela existe para absorver problemas.
2. **Dinheiro de quando.** O protótipo falava em dinheiro de hoje. O cartão mostra valores de janeiro de 2029. O bloco segue o cartão e escreve isso na tela.
3. **Imóvel vazio.** O protótipo só diminuía o aluguel. No motor, os custos do imóvel continuam sendo pagos com ele vazio, então a perda é maior e mais real.
4. **Juros depois de 2029.** O motor usa um rendimento fixo acima da inflação, que vem dos parâmetros da família. O teste baixa esse número na proporção certa, e também os juros até 2028.
5. **Sobra.** O cartão já mostra quanto sobra. O bloco não mostra outra sobra, porque a conta de "quanto cabe" daria um valor diferente ao lado do primeiro.

## Prova feita antes do plano

O motor real rodou fora do app, com a família inventada: R$ 3,6 milhões guardados, dois imóveis alugados e três níveis de gasto.

- Com gasto de R$ 17.000 em valor de hoje, só 1 das 10 duplas derruba 2029: juros menores com inflação maior.
- Com R$ 15.500 e com R$ 14.000, nenhuma dupla derruba.
- As 10 duplas levaram menos de um décimo de segundo neste computador.

## Arquivos

Nenhuma mudança no motor, no banco, no login ou em bibliotecas.

- Novo: `codigo/src/lib/resistencia2029.ts`, com a conta. Ela copia os dados, aplica o problema e chama o motor.
- Novo: `codigo/src/lib/resistencia2029.test.ts`.
- Novo: `codigo/src/componentes/Resistencia2029.tsx`, com o bloco.
- Novo: `codigo/src/componentes/Resistencia2029.test.ts`.
- Alterado: `codigo/src/componentes/RumoA2029.tsx`, só para encaixar o bloco.
- Alterado: `codigo/src/telas/planejamento/Planejamento.tsx`, só para ligar o bloco ali e em nenhuma outra tela.
- Alterado: `codigo/src/componentes/RumoA2029.css`, só com estilos novos.

## Etapas

1. **A conta e os testes dela.** Nada aparece na tela.
2. **As duas frases e o bloco**, com o olho fechado escondendo tudo.
3. **Gráfico e perguntas prontas.**
4. **Verificação completa e prévia** no modo exemplo, em celular e computador.

## Testes

- Sem problema nenhum, o resultado é idêntico ao do cartão.
- Gastar exatamente "quanto cabe" zera a falta com margem, a menos de arredondamento de centavos.
- Cada problema piora 2029 ou deixa igual, nunca melhora.
- Aluguel que hoje não conta para 2029 não entra no teste.
- Os dados da família não mudam depois do teste.
- Família sem gasto informado, sem imóvel ou com 2029 no vermelho.
- Olho fechado: nenhum valor, frase com número ou gráfico.
- Filha e quem ajuda na casa não veem o bloco.

## Riscos e como cada um é tratado

- **Parecer certeza.** A palavra "estimativa" fica junto da resposta.
- **Cartão comprido demais.** Só duas frases à vista; o resto fica fechado.
- **Aplicação com taxa própria.** O teste não mexe na taxa contratada dela, e a tela explica isso.
- **Contrato de aluguel que acaba depois de 2029.** O gráfico supõe renovação, e a tela explica isso.

## O que muda para 2029

A família deixa de saber só se fecha e passa a saber **quanto aguenta**. A mesma conta depois serve às ideias de Início, Família, Desejos, Orçamento e Viagens, com um número só em todas.

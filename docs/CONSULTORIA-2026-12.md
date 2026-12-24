# Consultoria da Central da Família (dezembro de 2026)

Feita em 23 e 24/12/2026, a partir do ramo `claude/mesa-e-fila`.
Este trabalho só leu o código, rodou o app com dados de exemplo e simulou com famílias inventadas.
Nenhum arquivo do app foi mudado. Nada foi publicado. Nada rodou no banco. Nenhum dado real foi usado.

Como ler as provas:
- "Vi na tela" quer dizer: visto no app de exemplo, com os passos escritos.
- "Li no código" quer dizer: está no arquivo e na linha citados, mas não foi visto na tela.
- O que não tem prova ficou de fora.

Este documento é salvo ao fim de cada rodada. Esta versão traz a rodada 1 (as abas, uma a uma).

## Parte 2. Relatório por aba (rodada 1)

Dez leitores passaram pelo app: seis pelas abas, um pelo código, um pela segurança, um pelo celular e um como cliente novo.
Depois, cada prova principal foi conferida de novo no código, linha por linha.

### A régua: o que o cliente novo precisa ver sem ajuda

1. O saldo que tem hoje: em parte. O Início mostra o aplicado. O saldo em conta aparece como "Ainda sem dado", lá embaixo no celular. Não há um total com tudo.
2. Quanto rendeu e quanto vai render: em parte. "Rendeu hoje", no mês e desde o início aparecem no Guardado. Quanto vai render por mês e por ano não aparece em tela nenhuma.
3. Quanto pode gastar no mês: em parte. O cliente novo achou cinco números diferentes com esse sentido (R$ 375 hoje, R$ 3.000, R$ 5.461,52, R$ 18.750 e "sobram R$ 18.750").
4. Definir o próprio salário e ver o efeito mês a mês: não. O app não tem "salário de cada um saindo do caixa". Tem salário que entra (renda) e limite de gasto de cada pessoa.
5. Ver como a renda de 2029 muda se o salário subir ou descer: em parte. O número muda quando se mexe no limite, mas a tela não mostra o antes e o depois lado a lado.

### Início (nota 5,5)

- Promete: a casa em uma olhada.
- Entrega: o que pode gastar hoje, o que rendeu hoje, o plano de 2029 e os avisos.
- Confunde:
  - R$ 389 aparece três vezes no topo com nomes diferentes ("Devendo no mês", "Passou", "Resta no mês"). Vi na tela.
  - "Rendeu hoje" dá R$ 31,32 no Início e R$ 24,51 no Escritório. Um lê todas as aplicações, o outro só as da pessoa. Li no código: `codigo/src/api/exemplo.ts:1642` e `codigo/src/api/exemplo2.ts:1025`.
  - "Ver diferença com margem" só leva a tela para o topo. Li no código: `codigo/src/telas/inicio/Inicio.tsx:336-338`.
- Falta: saldo total, salário e projeção. A palavra "salário" só aparece num texto de ajuda. Busca feita nas pastas `telas/inicio` e `componentes/painel-inicio`.
- Desde 22/11: quase não mudou (só até 27/11).

### Escritório (nota 5)

- Promete: a equipe de 19 trabalhando pela família.
- Entrega: os 19 estão à vista na lista.
- Confunde:
  - Oito dos 19 dizem "Ainda sem dado". Vi na tela.
  - As contagens se contradizem: "4 aguardando resposta" ao lado de "Precisa de você 5". Li no código: `codigo/src/componentes/escritorio/modeloPosto.ts:26-27`.
  - Um recebimento de novembro, já vencido, aparece como "o próximo". A lista pega o mais antigo em aberto sem olhar a data de hoje. Li no código: `codigo/src/app/useEquipe.ts:93-99`.
  - Editar uma renda apaga o tipo dela. Uma renda extra editada passa a contar como salário fixo até 2028. Li no código: `codigo/src/telas/escritorio/Ficha.tsx:1268-1273`.
- No celular: a cena corta e as etiquetas têm 28 pontos de altura (o mínimo confortável é 44). Vi na tela.

### Gastos (nota 6)

- Entrega: o que saiu no mês, por pessoa e por limite.
- Confunde: a parcela tem duas contas. "Saiu R$ 9.839,60" soma a compra de R$ 1.200 inteira; a visão por limite conta só a parcela de R$ 200. Vi na tela. Código: `codigo/src/telas/lancamentos/Lancamentos.tsx:68`.
- Colar extrato suja o mês. Vi na tela, com extrato inventado:
  - "Pagamento fatura" e "Aplicação CDB" entraram como gasto. "Devendo no mês" foi de R$ 389 para R$ 4.741,80.
  - A lista de palavras só reconhece dinheiro que entra. Li no código: `codigo/src/lib/extrato.ts:71-72`.
  - "Já anotado" compara só valor e data: "Posto R$ 210" foi confundido com "Salão R$ 210". Li no código: `codigo/src/lib/extrato.ts:225-229`.

### Anotar (nota 6,5)

- Entrega: anotar um gasto em poucos toques.
- Confunde:
  - A frase de depois do gasto nunca aparece. O Anotar monta o texto, mas quando existe "Desfazer" o aviso joga a mensagem fora. A pessoa só vê "Salvo · Desfazer". Vi na tela. Código: `codigo/src/app/useAvisos.ts:21-31`.
  - No celular, o teclado do valor abre tampado pelo botão de salvar. Dois leitores viram, cada um por sua conta. Código: `codigo/src/telas/lancar/Lancar.tsx:510`.
  - Os detalhes abrem sozinhos, porque "quem pagou" já vem preenchido. Li no código: `codigo/src/telas/lancar/Lancar.tsx:158-179`.
  - O aviso de sem internet diz "nada novo é salvo" e o Anotar diz "ficou guardado neste aparelho". Li no código: `codigo/src/app/App.tsx:207`.

### Cartões (nota 5,5)

- Entrega: mês e valor de seis faturas.
- Falta: abrir a fatura para ver as compras e quando cada parcela acaba. "E se eu comprar?" só responde pelo mês de hoje. Vi na tela.

### Meu orçamento (nota 6,5)

- Entrega: o limite de cada um e o que já foi usado.
- Confunde: "Dá para comprar?" só responde sobre este mês. Diz "Cabe em 2026-12" (data em formato de máquina) ou "Não cabe neste mês". Não diz em que mês cabe nem o efeito em 2029. Vi na tela. Código: `codigo/src/telas/meu-orcamento/MeuOrcamento.tsx:474-480`.
- A melhor conta do app já existe, mas só para viagem e no fim da página: "Esperem 6 meses. Cabe em julho de 2027 e tira R$ 44 por mês de 2029". Vi na tela. Código: `codigo/src/lib/antesDeComprar.ts:56`.
- Falta: a palavra "salário" não aparece em nenhuma das seis telas vistas.

### Desejos (nota 7,5, a melhor)

- Entrega: mês e custo em 2029 de cada desejo: "Cabe a partir de 02/2027. Tira R$ 34,68 por mês da renda de 2029, para sempre." Vi na tela.
- Confunde:
  - "Do meu salário" na verdade é o limite de gasto. Li no código: `codigo/src/lib/desejosDoSalario.ts:1-3`.
  - Diz "Cabe no plano até 12/2028" enquanto a Viagem diz "já faltam R$ 13.306 por mês em 2029". Vi na tela.

### Carteira (nota 6) e Guardado (nota 6)

- Entrega: quanto rendeu hoje, no mês e desde o início.
- Defeito visível: letras quebradas na folha de cada aplicação ("ProteÃ§Ã£o", "nÃ£o paga"), desde 22/11. Vi na tela. Código: `codigo/src/componentes/FichaAplicacao.tsx:11-22`.
- Aplicação sem taxa:
  - Na tela não dá para salvar com o campo vazio nem com zero. O campo já vem com 100 e o texto diz "Não sabe? Deixe 100." Não existe "falta informar". Vi na tela. Código: `codigo/src/telas/guardado/Guardado.tsx:689`.
  - Se a taxa chegar vazia por outro caminho, vira 0%. Li no código: `codigo/src/lib/futuroReceitas.ts:339-344`.
  - No plano de 2029, esse zero só pesa em aplicação com data de resgate. Sem data, a conta usa a taxa da família. Li no código: `codigo/src/lib/futuro/f4_linha.ts:36`.
- Falta: quanto vai render por mês e por ano. A conta existe e só um cartão usa. Li no código: `codigo/src/lib/guardado.ts:311`.
- Contra a regra "dinheiro aplicado não se mexe": o botão "Tirar dinheiro" fica na primeira fila, e a folha não mostra imposto nem efeito em 2029. Vi na tela. Código: `codigo/src/telas/guardado/Guardado.tsx:285`.
- Vencimento avisa pela metade: só 15 dias antes, sem nome, valor nem data, e some das 22h às 7h. Li no código: `codigo/src/lib/insights/motor.ts:62` e `:188`.
- "Meses que o dinheiro aguenta" dá 15 na Carteira e 40 no Guardado, para a mesma família. São duas contas. Li no código: `codigo/src/lib/mapaCarteira.ts:45-51` e `codigo/src/telas/guardado/Guardado.tsx:165-171`.
- O total difere 1 centavo: R$ 75.693,44 em cima e R$ 75.693,45 na lista de bancos. Vi na tela.

### Imóveis, dentro da Carteira (nota 7)

- Entrega: caderno do aluguel e dinheiro na rua.
- Confunde: marcar contrato "Sim" escolhe sozinho 12/2027. Resultado: "renove para contar" e aluguel R$ 0 em 2029. Vi na tela. Código: `codigo/src/telas/carteira/Imoveis.tsx:319`.
- O lado da renda de cada bem é assunto da "Fábrica de renda 2029": só citado aqui.

### Planejamento (nota 6)

- Promete: "Já dá para viver só de rendimentos?"
- Entrega: uma resposta em uma frase ("Em jan/2029 faltam R$ 14.685,74 por mês"), a Mesa de decisões e o "Testar 2029". Vi na tela.
- Confunde:
  - O saldo mês a mês até dez/2028 existe, mas fica dentro de "Ver o plano antigo". Vi na tela. Código: `codigo/src/telas/planejamento/Parametros.tsx:272-278`.
  - A lista "cobertura mês a mês" parece o futuro da família e não é: "jan/2029: 12%", "fev/2029: 2%". Cada linha é outra pergunta. Vi na tela. Código: `codigo/src/lib/rumo2029.ts:46-54`.
  - "Salário" quer dizer três coisas no app: renda que entra, tipo de recebimento e "salário da gordura".
- Falta:
  - Mudar o valor de um salário e apagar um salário. Só dá para criar mais um. Vi na tela.
  - Um controle de salário no "Testar 2029". Hoje são quatro: gasto, juros, inflação e imóveis vazios. Li no código: `codigo/src/componentes/Resistencia2029.tsx:74-79`.
  - Saldo ano a ano depois de 2029, em texto.
- No celular: a tela tem mais de 13 telas de rolagem e 114 controles. Vi na tela.

### Projeção (nota 5)

- Promete: "o plano do Caixa e o que saiu dele".
- Entrega: previsto contra realizado em porcentagem, o porquê da diferença e as decisões em aberto com mês e valor. Vi na tela.
- Confunde:
  - Para em dez/2028 e não diz quanto isso rende em 2029.
  - As abas discordam sobre dez/2028 no exemplo: Planejamento diz R$ 150.518,90 e Projeção diz R$ 1.191.283,51. Nada explica. Vi na tela.
  - Não usa nada do que a família anota na Central. Lê o Caixa da Família, outro lugar com outra senha. Li no código: `codigo/src/api/caixa.ts:1-3`.
  - "07/12" e "Recomendação do Galdino" estão fixos no código. Li no código: `codigo/src/lib/projecaoRitmo.ts:99` e `codigo/src/telas/projecao/Decisoes.tsx:95`.

### Casa (nota 6)

- Entrega: a folha de quem ajuda na casa.
- Falta: da folha, só o 13º entra no plano de 2029, e sem aparecer em tela nenhuma. Férias e guia do governo não entram em conta. Li no código: `codigo/src/lib/futuro/f4_linha.ts:185-197`.

### Viagens (nota 6,5)

- Entrega: a simulação com o teto e o cofrinho do cruzeiro. A viagem posta no plano em Desejos entra no "pode gastar". Li no código: `codigo/src/app/useSeparacao.ts:93`.
- Confunde:
  - Guardar no cofrinho não muda o "pode gastar": a frase "Ainda dá R$ 9.625 este mês" ficou igual antes e depois. Vi na tela. Código: `codigo/src/componentes/CofrinhoDoCruzeiro.tsx:35`.
  - O teto de viagem só vale dentro da simulação, não para a viagem posta no plano. Li no código: `codigo/src/componentes/ViagemDaFamilia.tsx:90`.
  - A simulação não vira plano: é preciso digitar de novo em Desejos.

### Família (nota 7), Ajustes (nota 4) e Privacidade (nota 7)

- Ajustes não tem renda, salário, meta nem taxa, e nem atalho para onde ficam. Li no código: `codigo/src/telas/ajustes/Ajustes.tsx:368`.
- Privacidade não mudou desde 22/11.

### Segurança e privacidade

- Quem ajuda na casa nunca viu dinheiro: 13 endereços testados, nenhum "R$". Vi na tela. Código: `codigo/src/lib/rotas.ts:51`.
- A filha só vê o que é dela.
- O olho fechado esconde os valores em reais, mas deixa passar:
  - porcentagens na Projeção ("11,8% abaixo do planejado"). Vi na tela. Código: `codigo/src/lib/projecao.ts:161`.
  - frases de situação ("atrasado há 13 dias", "Passou do combinado"). Vi na tela.
- Sair da conta não desliga o aviso das 19h no celular. Li no código: `codigo/src/api/real.ts:275`.
- Fotos de rosto não têm como apagar. Li nas mudanças do banco; nada rodou no banco.

### Celular (375 de largura)

- Sem defeito: nenhuma rolagem para o lado, o menu cabe, o tema escuro funciona.
- A cena 3D aparece em 8 das 13 telas e empurra o número principal para baixo. No Planejamento ele fica atrás da barra. Vi na tela.
- Sem internet, abrir uma tela nova derruba o app de exemplo. Vi na tela; no app publicado não foi verificado.

### Código

- Os verificadores: tipos passaram; avisos do padrão em 194, no teto de 194.
- Testes: rodaram com a máquina carregada e muitos falharam por tempo esgotado. Não vale como resultado. Fica para conferir em máquina livre.
- A cobertura de 2029 tem duas contas: a tela usa uma e quase todos os testes conferem a outra, que nenhuma tela chama. Li no código: `codigo/src/componentes/RumoA2029.tsx:82` e `codigo/src/lib/rumo2029.ts:323`.
- `centavos(10.075)` ainda dá 10,07. Li no código: `codigo/src/lib/formato.ts:26-28`.
- Arquivos grandes: o Anotar cresceu para 1.219 linhas.

### O que mudou desde a análise de 22/11/2026

- Novo: a aba Projeção inteira (09 a 11/12), a Mesa de decisões e o "Testar 2029" (23/12), o salário entrando na conta até 2029 (22/11), a fila de desejos e a viagem da família (23/12).
- Igual: o Início, a Privacidade, as letras quebradas na folha da aplicação e o arredondamento de centavos.
- A aba Viagens foi criada em 03/12 e saiu em 23/12.

## Parte 3. Simulação do caixa (rodada 2)

Três famílias inventadas, três salários para cada uma. Nenhum número aqui é da família real.
As contas são as do próprio app: o plano foi chamado por fora, sem escrever conta nova.

### As três famílias

- Família Souza (aperto): entram R$ 12.000 por mês, contas de R$ 8.500, R$ 60.000 aplicados e R$ 3.000 em conta.
- Família Lima (equilíbrio): entram R$ 25.000, contas de R$ 14.000, R$ 400.000 aplicados e R$ 10.000 em conta.
- Família Prado (folga): entram R$ 45.000, contas de R$ 15.000, R$ 7.500.000 aplicados, R$ 30.000 em conta e um apartamento alugado por R$ 3.500.
- "Salário" é quanto cada um dos dois adultos tira por mês. Baixo, médio e alto:
  - Souza: R$ 1.000, R$ 1.750 e R$ 2.500.
  - Lima: R$ 3.000, R$ 4.500 e R$ 6.000.
  - Prado: R$ 5.000, R$ 8.000 e R$ 11.000.
- A ordem do mês é a sua: entrou dinheiro, saem as contas, sai o salário de cada um, o resto é guardado.
- O app não tem "salário que sai". Na simulação ele entrou como parte do limite do mês, que é o que o app tem de mais perto.

### O que a simulação mostrou

1. Cada R$ 1.000 a mais de salário por pessoa tira R$ 182,31 por mês da renda de 2029. Vale igual nas três famílias. Duas contas diferentes do app chegam ao mesmo número.
2. O mesmo R$ 1.000 também aumenta o gasto de 2029 em R$ 2.173,60 por mês. Somando, o que falta em 2029 cresce R$ 2.355,91 por mês.
3. Só a família Prado fecha 2029. O maior salário que fecha é R$ 6.348,14 por pessoa com a margem de segurança, e R$ 7.542,09 sem a margem.
4. Souza e Lima não fecham 2029 nem com salário zero. Faltam R$ 8.741,46 e R$ 12.752,76 por mês.
5. O app não tem conta que ache "o maior salário que ainda fecha". Foi achado por tentativa.

### Quando o dinheiro cai ou cresce, até dez/2028

- Souza, salário baixo: cresce desde jan/2027.
- Souza, salário médio: cai todo mês desde jan/2027. Chega a dez/2028 com R$ 54.156,78.
- Souza, salário alto: cai todo mês. Chega a dez/2028 com R$ 12.390,43. Com R$ 2.750 cada, o saldo já fica negativo em dez/2028.
- Lima, salário baixo e médio: cresce todos os meses.
- Lima, salário alto: cresce em 2027, só por causa do rendimento, e passa a cair em jan/2028 (R$ 435,76 no primeiro mês).
- Prado: cresce nos três salários.

### 2029, por mês

Família Souza:
- Baixo: renda R$ 314,03, gasto R$ 11.411,40. Faltam R$ 11.097,37.
- Médio: renda R$ 177,30, gasto R$ 13.041,60. Faltam R$ 12.864,30.
- Alto: renda R$ 40,56, gasto R$ 14.671,80. Faltam R$ 14.631,24.

Família Lima:
- Baixo: renda R$ 1.915,51, gasto R$ 21.736,00. Faltam R$ 19.820,49.
- Médio: renda R$ 1.642,05, gasto R$ 24.996,40. Faltam R$ 23.354,35.
- Alto: renda R$ 1.368,58, gasto R$ 28.256,80. Faltam R$ 26.888,22.

Família Prado (a renda inclui R$ 1.972,00 de aluguel):
- Baixo: renda R$ 33.158,94, gasto R$ 27.170,00. Sobram R$ 5.988,94. Fecha.
- Médio: renda R$ 32.612,01, gasto R$ 33.690,80. Faltam R$ 1.078,79.
- Alto: renda R$ 32.065,09, gasto R$ 40.211,60. Faltam R$ 8.146,51.

### Os cinco anos seguintes (2029 a 2034)

A conta do app supõe: nenhuma renda de fora depois de 2029, o gasto inteiro todo mês e o dinheiro rendendo 4% ao ano acima da inflação.

- Souza: o dinheiro acaba durante 2029, nos três salários. Pela mesma conta feita mês a mês: maio de 2029 no salário médio.
- Lima: acaba durante 2031 no salário baixo e durante 2030 no médio e no alto. Mês a mês: setembro de 2030 no médio.
- Prado, baixo: cresce. De R$ 9.526.396,39 em jan/2029 para R$ 9.922.738,78 em jan/2034.
- Prado, médio: cai devagar. De R$ 9.359.331,15 para R$ 9.287.938,19.
- Prado, alto: cai. De R$ 9.192.265,95 para R$ 8.653.137,66.

Os gráficos destas linhas estão no painel de decisões que acompanha este relatório.

### Conferência na mão

- Uma planilha separada, sem nada do app, refez os 9 casos, mês a mês.
- Foram 1.134 comparações com o plano do app. Zero diferenças, no centavo.
- Os centavos que sobram estão fora do plano:
  - `centavos(10.075)` dá 10,07 e devia dar 10,08. Prova: `codigo/src/lib/formato.ts:26-28`, rodado.
  - No Guardado, o total de cima e a soma da lista diferem 1 centavo. Prova: `codigo/src/lib/guardado.ts:228` e `:240`. Vi na tela.
- Uma escolha do plano que o texto dele não explica: são duas réguas de inflação. O limite do mês sobe pela inflação do ano anterior; o gasto de 2029, pela do próprio ano. O gasto de 2029 sai menor que o de dezembro de 2028, e o dinheiro necessário fica cerca de 4,5% menor. Prova: `codigo/src/lib/futuro/f8_reajuste.ts:23` e `codigo/src/lib/futuro/f3_necessario.ts:20-31`.

### Conferência da tela: onde o cliente faz conta de cabeça

A Família Lima foi cadastrada na tela do app de exemplo, como família nova. A tela quase bate com a simulação (R$ 499.538,16 contra R$ 501.581,30 em dez/2028); a diferença vem dos juros e da inflação que o exemplo usa.

1. Saldo de hoje: a tela mostra "Total aplicado R$ 400.000,00" e, longe, "Saldo em conta R$ 10.000,00". Falta a soma.
2. Quanto vai render este mês: o número está dentro de um "Por quê?" fechado, no Guardado.
3. Quanto rendeu em cada mês até 2028: a tela só mostra "jan/27 entra R$ 25.000 R$ 414.197,49".
4. Quanto sai por mês: não aparece. É preciso somar os limites e corrigir pela inflação de janeiro.
5. Contas, salário de cada um e guardado, em separado: nenhuma tela mostra.
6. Quanto pode gastar no mês: sete respostas (R$ 562,50; 4.500; 26.000; 26.000; 23.000; 22.000; 2.000). Duas delas não mudam quando o salário muda e passam da renda da família.
7. Saldo do mês de hoje: o mês a mês começa no mês que vem.
8. Saldo de 2029 em diante: só a frase "Encolhe até acabar por volta de 2031".
9. Renda de 2029 com outro salário: é preciso salvar, anotar e subtrair.
10. Saldo de dez/2028 com outro salário: a mesma subtração.
11. Mês em que o saldo começa a cair: é preciso ler 24 linhas.
12. Quanto da meta de renda já está coberto: os dois números estão em abas diferentes.
13. O que o vencimento faz com o dinheiro: a tela só diz "vence 30/06". No plano, esse dinheiro para de render depois da data.
14. Qual saldo de dez/2028 vale: Planejamento e Projeção dão números diferentes.

Também visto na tela:
- Não existe campo "contas" nem "salário de cada um". Tudo vira limite.
- Aplicação com taxa vazia ou zero não salva. A tela manda "Deixe 100". "Falta informar" não existe.

### Mês a mês de 2027, nos nove casos

"Sobrou" e "faltou" já contam o rendimento do mês. "Abaixo do piso" quer dizer: abaixo da reserva de 6 meses de gasto.
### Família Souza (aperto), salário baixo: R$ 1.000,00 por pessoa

- Entra por mês em 2027: R$ 12.000,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 10.972,50.
- Entrou menos saiu, todo mês de 2027: R$ 1.027,50.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 1.543,22 (rendeu R$ 515,72). Saldo: R$ 64.543,22. Abaixo do piso em R$ 1.291,78.
  - fev/27: sobrou R$ 1.504,53 (rendeu R$ 477,03). Saldo: R$ 66.047,75.
  - mar/27: sobrou R$ 1.568,17 (rendeu R$ 540,67). Saldo: R$ 67.615,92.
  - abr/27: sobrou R$ 1.563,08 (rendeu R$ 535,58). Saldo: R$ 69.179,00.
  - mai/27: sobrou R$ 1.593,80 (rendeu R$ 566,30). Saldo: R$ 70.772,80.
  - jun/27: sobrou R$ 1.588,09 (rendeu R$ 560,59). Saldo: R$ 72.360,89.
  - jul/27: sobrou R$ 1.619,85 (rendeu R$ 592,35). Saldo: R$ 73.980,74.
  - ago/27: sobrou R$ 1.633,11 (rendeu R$ 605,61). Saldo: R$ 75.613,85.
  - set/27: sobrou R$ 1.626,43 (rendeu R$ 598,93). Saldo: R$ 77.240,28.
  - out/27: sobrou R$ 1.659,79 (rendeu R$ 632,29). Saldo: R$ 78.900,07.
  - nov/27: sobrou R$ 1.652,46 (rendeu R$ 624,96). Saldo: R$ 80.552,53.
  - dez/27: sobrou R$ 1.686,91 (rendeu R$ 659,41). Saldo: R$ 82.239,44.
- Saldo no fim de 2027: R$ 82.239,44. No fim de 2028: R$ 95.923,11.

### Família Souza (aperto), salário médio: R$ 1.750,00 por pessoa

- Entra por mês em 2027: R$ 12.000,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 12.540,00.
- Entrou menos saiu, todo mês de 2027: -R$ 540,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: faltou R$ 24,28 (rendeu R$ 515,72). Saldo: R$ 62.975,72. Abaixo do piso em R$ 12.264,28.
  - fev/27: faltou R$ 74,55 (rendeu R$ 465,45). Saldo: R$ 62.901,17. Abaixo do piso em R$ 12.338,83.
  - mar/27: faltou R$ 25,09 (rendeu R$ 514,91). Saldo: R$ 62.876,08. Abaixo do piso em R$ 12.363,92.
  - abr/27: faltou R$ 41,96 (rendeu R$ 498,04). Saldo: R$ 62.834,12. Abaixo do piso em R$ 12.405,88.
  - mai/27: faltou R$ 25,64 (rendeu R$ 514,36). Saldo: R$ 62.808,48. Abaixo do piso em R$ 12.431,52.
  - jun/27: faltou R$ 42,50 (rendeu R$ 497,50). Saldo: R$ 62.765,98. Abaixo do piso em R$ 12.474,02.
  - jul/27: faltou R$ 26,19 (rendeu R$ 513,81). Saldo: R$ 62.739,79. Abaixo do piso em R$ 12.500,21.
  - ago/27: faltou R$ 26,41 (rendeu R$ 513,59). Saldo: R$ 62.713,38. Abaixo do piso em R$ 12.526,62.
  - set/27: faltou R$ 43,25 (rendeu R$ 496,75). Saldo: R$ 62.670,13. Abaixo do piso em R$ 12.569,87.
  - out/27: faltou R$ 26,98 (rendeu R$ 513,02). Saldo: R$ 62.643,15. Abaixo do piso em R$ 12.596,85.
  - nov/27: faltou R$ 43,81 (rendeu R$ 496,19). Saldo: R$ 62.599,34. Abaixo do piso em R$ 12.640,66.
  - dez/27: faltou R$ 27,56 (rendeu R$ 512,44). Saldo: R$ 62.571,78. Abaixo do piso em R$ 12.668,22.
- Saldo no fim de 2027: R$ 62.571,78. No fim de 2028: R$ 54.156,78.

### Família Souza (aperto), salário alto: R$ 2.500,00 por pessoa

- Entra por mês em 2027: R$ 12.000,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 14.107,50.
- Entrou menos saiu, todo mês de 2027: -R$ 2.107,50.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: faltou R$ 1.591,78 (rendeu R$ 515,72). Saldo: R$ 61.408,22. Abaixo do piso em R$ 23.236,78.
  - fev/27: faltou R$ 1.653,64 (rendeu R$ 453,86). Saldo: R$ 59.754,58. Abaixo do piso em R$ 24.890,42.
  - mar/27: faltou R$ 1.618,35 (rendeu R$ 489,15). Saldo: R$ 58.136,23. Abaixo do piso em R$ 26.508,77.
  - abr/27: faltou R$ 1.647,01 (rendeu R$ 460,49). Saldo: R$ 56.489,22. Abaixo do piso em R$ 28.155,78.
  - mai/27: faltou R$ 1.645,08 (rendeu R$ 462,42). Saldo: R$ 54.844,14. Abaixo do piso em R$ 29.800,86.
  - jun/27: faltou R$ 1.673,08 (rendeu R$ 434,42). Saldo: R$ 53.171,06. Abaixo do piso em R$ 31.473,94.
  - jul/27: faltou R$ 1.672,24 (rendeu R$ 435,26). Saldo: R$ 51.498,82. Abaixo do piso em R$ 33.146,18.
  - ago/27: faltou R$ 1.685,93 (rendeu R$ 421,57). Saldo: R$ 49.812,89. Abaixo do piso em R$ 34.832,11.
  - set/27: faltou R$ 1.712,94 (rendeu R$ 394,56). Saldo: R$ 48.099,95. Abaixo do piso em R$ 36.545,05.
  - out/27: faltou R$ 1.713,75 (rendeu R$ 393,75). Saldo: R$ 46.386,20. Abaixo do piso em R$ 38.258,80.
  - nov/27: faltou R$ 1.740,08 (rendeu R$ 367,42). Saldo: R$ 44.646,12. Abaixo do piso em R$ 39.998,88.
  - dez/27: faltou R$ 1.742,02 (rendeu R$ 365,48). Saldo: R$ 42.904,10. Abaixo do piso em R$ 41.740,90.
- Saldo no fim de 2027: R$ 42.904,10. No fim de 2028: R$ 12.390,43.

### Família Lima (equilíbrio), salário baixo: R$ 3.000,00 por pessoa

- Entra por mês em 2027: R$ 25.000,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 20.900,00.
- Entrou menos saiu, todo mês de 2027: R$ 4.100,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 7.456,28 (rendeu R$ 3.356,28). Saldo: R$ 417.456,28.
  - fev/27: sobrou R$ 7.185,39 (rendeu R$ 3.085,39). Saldo: R$ 424.641,67.
  - mar/27: sobrou R$ 7.576,14 (rendeu R$ 3.476,14). Saldo: R$ 432.217,81.
  - abr/27: sobrou R$ 7.523,57 (rendeu R$ 3.423,57). Saldo: R$ 439.741,38.
  - mai/27: sobrou R$ 7.699,74 (rendeu R$ 3.599,74). Saldo: R$ 447.441,12.
  - jun/27: sobrou R$ 7.644,15 (rendeu R$ 3.544,15). Saldo: R$ 455.085,27.
  - jul/27: sobrou R$ 7.825,35 (rendeu R$ 3.725,35). Saldo: R$ 462.910,62.
  - ago/27: sobrou R$ 7.889,41 (rendeu R$ 3.789,41). Saldo: R$ 470.800,03.
  - set/27: sobrou R$ 7.829,18 (rendeu R$ 3.729,18). Saldo: R$ 478.629,21.
  - out/27: sobrou R$ 8.018,08 (rendeu R$ 3.918,08). Saldo: R$ 486.647,29.
  - nov/27: sobrou R$ 7.954,70 (rendeu R$ 3.854,70). Saldo: R$ 494.601,99.
  - dez/27: sobrou R$ 8.148,84 (rendeu R$ 4.048,84). Saldo: R$ 502.750,83.
- Saldo no fim de 2027: R$ 502.750,83. No fim de 2028: R$ 585.113,98.

### Família Lima (equilíbrio), salário médio: R$ 4.500,00 por pessoa

- Entra por mês em 2027: R$ 25.000,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 24.035,00.
- Entrou menos saiu, todo mês de 2027: R$ 965,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 4.321,28 (rendeu R$ 3.356,28). Saldo: R$ 414.321,28.
  - fev/27: sobrou R$ 4.027,22 (rendeu R$ 3.062,22). Saldo: R$ 418.348,50.
  - mar/27: sobrou R$ 4.389,62 (rendeu R$ 3.424,62). Saldo: R$ 422.738,12.
  - abr/27: sobrou R$ 4.313,48 (rendeu R$ 3.348,48). Saldo: R$ 427.051,60.
  - mai/27: sobrou R$ 4.460,87 (rendeu R$ 3.495,87). Saldo: R$ 431.512,47.
  - jun/27: sobrou R$ 4.382,98 (rendeu R$ 3.417,98). Saldo: R$ 435.895,45.
  - jul/27: sobrou R$ 4.533,26 (rendeu R$ 3.568,26). Saldo: R$ 440.428,71.
  - ago/27: sobrou R$ 4.570,37 (rendeu R$ 3.605,37). Saldo: R$ 444.999,08.
  - set/27: sobrou R$ 4.489,81 (rendeu R$ 3.524,81). Saldo: R$ 449.488,89.
  - out/27: sobrou R$ 4.644,54 (rendeu R$ 3.679,54). Saldo: R$ 454.133,43.
  - nov/27: sobrou R$ 4.562,16 (rendeu R$ 3.597,16). Saldo: R$ 458.695,59.
  - dez/27: sobrou R$ 4.719,90 (rendeu R$ 3.754,90). Saldo: R$ 463.415,49.
- Saldo no fim de 2027: R$ 463.415,49. No fim de 2028: R$ 501.581,30.

### Família Lima (equilíbrio), salário alto: R$ 6.000,00 por pessoa

- Entra por mês em 2027: R$ 25.000,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 27.170,00.
- Entrou menos saiu, todo mês de 2027: -R$ 2.170,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 1.186,28 (rendeu R$ 3.356,28). Saldo: R$ 411.186,28.
  - fev/27: sobrou R$ 869,05 (rendeu R$ 3.039,05). Saldo: R$ 412.055,33.
  - mar/27: sobrou R$ 1.203,11 (rendeu R$ 3.373,11). Saldo: R$ 413.258,44.
  - abr/27: sobrou R$ 1.103,40 (rendeu R$ 3.273,40). Saldo: R$ 414.361,84.
  - mai/27: sobrou R$ 1.221,99 (rendeu R$ 3.391,99). Saldo: R$ 415.583,83.
  - jun/27: sobrou R$ 1.121,81 (rendeu R$ 3.291,81). Saldo: R$ 416.705,64.
  - jul/27: sobrou R$ 1.241,17 (rendeu R$ 3.411,17). Saldo: R$ 417.946,81.
  - ago/27: sobrou R$ 1.251,33 (rendeu R$ 3.421,33). Saldo: R$ 419.198,14.
  - set/27: sobrou R$ 1.150,44 (rendeu R$ 3.320,44). Saldo: R$ 420.348,58.
  - out/27: sobrou R$ 1.270,99 (rendeu R$ 3.440,99). Saldo: R$ 421.619,57.
  - nov/27: sobrou R$ 1.169,62 (rendeu R$ 3.339,62). Saldo: R$ 422.789,19.
  - dez/27: sobrou R$ 1.290,97 (rendeu R$ 3.460,97). Saldo: R$ 424.080,16.
- Saldo no fim de 2027: R$ 424.080,16. No fim de 2028: R$ 418.048,74.

### Família Prado (folga), salário baixo: R$ 5.000,00 por pessoa

- Entra por mês em 2027: R$ 46.972,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 26.125,00.
- Entrou menos saiu, todo mês de 2027: R$ 20.847,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 82.487,95 (rendeu R$ 61.640,95). Saldo: R$ 7.612.487,95.
  - fev/27: sobrou R$ 77.110,37 (rendeu R$ 56.263,37). Saldo: R$ 7.689.598,32.
  - mar/27: sobrou R$ 83.794,43 (rendeu R$ 62.947,43). Saldo: R$ 7.773.392,75.
  - abr/27: sobrou R$ 82.419,58 (rendeu R$ 61.572,58). Saldo: R$ 7.855.812,33.
  - mai/27: sobrou R$ 85.155,07 (rendeu R$ 64.308,07). Saldo: R$ 7.940.967,40.
  - jun/27: sobrou R$ 83.746,93 (rendeu R$ 62.899,93). Saldo: R$ 8.024.714,33.
  - jul/27: sobrou R$ 86.537,71 (rendeu R$ 65.690,71). Saldo: R$ 8.111.252,04.
  - ago/27: sobrou R$ 87.246,11 (rendeu R$ 66.399,11). Saldo: R$ 8.198.498,15.
  - set/27: sobrou R$ 85.786,81 (rendeu R$ 64.939,81). Saldo: R$ 8.284.284,96.
  - out/27: sobrou R$ 88.662,56 (rendeu R$ 67.815,56). Saldo: R$ 8.372.947,52.
  - nov/27: sobrou R$ 87.168,62 (rendeu R$ 66.321,62). Saldo: R$ 8.460.116,14.
  - dez/27: sobrou R$ 90.101,93 (rendeu R$ 69.254,93). Saldo: R$ 8.550.218,07.
- Saldo no fim de 2027: R$ 8.550.218,07. No fim de 2028: R$ 9.526.396,39.

### Família Prado (folga), salário médio: R$ 8.000,00 por pessoa

- Entra por mês em 2027: R$ 46.972,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 32.395,00.
- Entrou menos saiu, todo mês de 2027: R$ 14.577,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 76.217,95 (rendeu R$ 61.640,95). Saldo: R$ 7.606.217,95.
  - fev/27: sobrou R$ 70.794,03 (rendeu R$ 56.217,03). Saldo: R$ 7.677.011,98.
  - mar/27: sobrou R$ 77.421,40 (rendeu R$ 62.844,40). Saldo: R$ 7.754.433,38.
  - abr/27: sobrou R$ 75.999,40 (rendeu R$ 61.422,40). Saldo: R$ 7.830.432,78.
  - mai/27: sobrou R$ 78.677,31 (rendeu R$ 64.100,31). Saldo: R$ 7.909.110,09.
  - jun/27: sobrou R$ 77.224,59 (rendeu R$ 62.647,59). Saldo: R$ 7.986.334,68.
  - jul/27: sobrou R$ 79.953,53 (rendeu R$ 65.376,53). Saldo: R$ 8.066.288,21.
  - ago/27: sobrou R$ 80.608,03 (rendeu R$ 66.031,03). Saldo: R$ 8.146.896,24.
  - set/27: sobrou R$ 79.108,08 (rendeu R$ 64.531,08). Saldo: R$ 8.226.004,32.
  - out/27: sobrou R$ 81.915,48 (rendeu R$ 67.338,48). Saldo: R$ 8.307.919,80.
  - nov/27: sobrou R$ 80.383,54 (rendeu R$ 65.806,54). Saldo: R$ 8.388.303,34.
  - dez/27: sobrou R$ 83.244,06 (rendeu R$ 68.667,06). Saldo: R$ 8.471.547,40.
- Saldo no fim de 2027: R$ 8.471.547,40. No fim de 2028: R$ 9.359.331,15.

### Família Prado (folga), salário alto: R$ 11.000,00 por pessoa

- Entra por mês em 2027: R$ 46.972,00. Sai por mês em 2027 (contas + 2 salários, já com o reajuste de janeiro): R$ 38.665,00.
- Entrou menos saiu, todo mês de 2027: R$ 8.307,00.
- Mês a mês (o quanto o saldo mudou, já com o rendimento, e o saldo no fim):
  - jan/27: sobrou R$ 69.947,95 (rendeu R$ 61.640,95). Saldo: R$ 7.599.947,95.
  - fev/27: sobrou R$ 64.477,69 (rendeu R$ 56.170,69). Saldo: R$ 7.664.425,64.
  - mar/27: sobrou R$ 71.048,37 (rendeu R$ 62.741,37). Saldo: R$ 7.735.474,01.
  - abr/27: sobrou R$ 69.579,23 (rendeu R$ 61.272,23). Saldo: R$ 7.805.053,24.
  - mai/27: sobrou R$ 72.199,55 (rendeu R$ 63.892,55). Saldo: R$ 7.877.252,79.
  - jun/27: sobrou R$ 70.702,25 (rendeu R$ 62.395,25). Saldo: R$ 7.947.955,04.
  - jul/27: sobrou R$ 73.369,35 (rendeu R$ 65.062,35). Saldo: R$ 8.021.324,39.
  - ago/27: sobrou R$ 73.969,96 (rendeu R$ 65.662,96). Saldo: R$ 8.095.294,35.
  - set/27: sobrou R$ 72.429,34 (rendeu R$ 64.122,34). Saldo: R$ 8.167.723,69.
  - out/27: sobrou R$ 75.168,39 (rendeu R$ 66.861,39). Saldo: R$ 8.242.892,08.
  - nov/27: sobrou R$ 73.598,45 (rendeu R$ 65.291,45). Saldo: R$ 8.316.490,53.
  - dez/27: sobrou R$ 76.386,20 (rendeu R$ 68.079,20). Saldo: R$ 8.392.876,73.
- Saldo no fim de 2027: R$ 8.392.876,73. No fim de 2028: R$ 9.192.265,95.

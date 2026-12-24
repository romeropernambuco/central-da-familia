# Consultoria da Central da Família (dezembro de 2026)

Feita em 23 e 24/12/2026, a partir do ramo `claude/mesa-e-fila`.
Este trabalho só leu o código, rodou o app com dados de exemplo e simulou com famílias inventadas.
Nenhum arquivo do app foi mudado. Nada foi publicado. Nada rodou no banco. Nenhum dado real foi usado.

Como foi feito, em quatro rodadas:
1. Dez leitores passaram pelo app, aba por aba.
2. Quatro simularam o caixa de três famílias inventadas e conferiram as contas na mão e na tela.
3. Cinco especialistas deram cinco recomendações cada. Um sexto tentou derrubar as dez mais fortes.
4. Três conferentes, que não viram o resto, conferiram as provas, a leitura e o que já existe.

Como ler as provas:
- "Vi na tela" quer dizer: visto no app de exemplo, com os passos escritos.
- "Li no código" quer dizer: está no arquivo e na linha citados, mas não foi visto na tela.
- "Rodei" quer dizer: a conta do próprio app foi chamada com números inventados.
- O que não tem prova ficou de fora.

O lado da renda de cada bem (ficha do bem, academias, energia solar, documentos, imposto) é da conversa "Fábrica de renda 2029". Aqui ele só é citado.

## Parte 1. Resumo de uma tela

**Nota: 6 de 10.** O app é um bom caderno do mês.
Ainda não mostra bem se o dinheiro dá para viver de renda em 2029.
As contas do plano de 2029 estão certas no centavo.

**Os 3 maiores problemas**
1. O mês não aparece na sua ordem (entrou, contas, salário de cada um, guardado). O saldo mês a mês até 2028 fica escondido em "Ver o plano antigo".
2. A mesma pergunta tem vários números. "Quanto posso gastar no mês" teve sete respostas na mesma família, de R$ 562,50 a R$ 26.000.
3. O app avisa tarde ou aconselha o impossível. Ele mostra "Guardar a mais por mês R$ 172.584,64" a uma família em que sobram R$ 1.700.

**As 3 primeiras coisas a fazer** (não esperam decisão)
1. Dado que falta aparece como "não chegou", e não como zero. Pequeno. Num teste, um zero escondeu R$ 875 por mês da renda de 2029.
2. A fatura avisa antes: "Nubank fecha em 03/01. Hoje está em R$ 1.245. Vence 10/01." Pequeno.
3. A compra parcelada mostra o que ela faz em cada mês, antes de salvar. Médio.

**A decisão que mais pesa** (Parte 5, decisão 1)
O "salário da gordura" continua podendo pagar o mês, ou nem ele sai do guardado?
Exemplo: entram R$ 25.000. Com "continua", o app diz que dá para gastar R$ 26.000. Com "não sai", R$ 23.000.

Nada muda no app sem o seu "pode".

## Parte 2. Relatório por aba

Dez leitores passaram pelo app: seis pelas abas, um pelo código, um pela segurança, um pelo celular e um como cliente novo.
Depois, cada prova principal foi conferida de novo no código, linha por linha.
Os números do app de exemplo mudam com o dia e com o que cada leitor anotou nele. Por isso o mesmo item pode aparecer com valores um pouco diferentes de uma parte para outra.

### A régua: o que o cliente novo precisa ver sem ajuda

1. O saldo que tem hoje: em parte. O Início mostra o aplicado. O saldo em conta aparece como "Ainda sem dado", lá embaixo no celular. Não há um total com tudo.
2. Quanto rendeu e quanto vai render: em parte. "Rendeu hoje", no mês e desde o início aparecem no Guardado. Quanto vai render por mês e por ano não aparece em tela nenhuma.
3. Quanto pode gastar no mês: em parte. O cliente novo achou cinco respostas com esse sentido, em quatro valores (R$ 375 hoje, R$ 3.000, R$ 5.461,52 e R$ 18.750, que aparece duas vezes). Com a Família Lima cadastrada, na Parte 3, foram sete.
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
  - Na tela não dá para salvar com o campo vazio nem com zero. O campo já vem com 100 e o texto diz "Não sabe? Deixe 100." Na hora de salvar, não existe a opção "falta informar". Vi na tela. Código: `codigo/src/telas/guardado/Guardado.tsx:689`.
  - Se a taxa chegar vazia por outro caminho, vira 0%. Li no código: `codigo/src/lib/futuroReceitas.ts:339-344`.
  - No plano de 2029, esse zero só pesa em aplicação com data de resgate. Sem data, a conta usa a taxa da família. Li no código: `codigo/src/lib/futuro/f4_linha.ts:36`.
- Falta: quanto vai render por mês e por ano. A conta existe e só dois lugares usam (o salário da gordura e as viagens planejadas). Nenhum mostra quanto rende por ano. Li no código: `codigo/src/lib/guardado.ts:311`.
- Contra a regra "dinheiro aplicado não se mexe": o botão "Tirar dinheiro" fica na primeira fila, e a folha não mostra imposto nem efeito em 2029. Vi na tela. Código: `codigo/src/telas/guardado/Guardado.tsx:285`.
- Vencimento avisa pela metade: só 15 dias antes, sem nome, valor nem data, e some das 22h às 7h. Li no código: `codigo/src/lib/insights/motor.ts:62` e `:185-191`.
- "Meses que o dinheiro aguenta" dá 15 na Carteira e 40 no Guardado, para a mesma família. São duas contas. Li no código: `codigo/src/lib/mapaCarteira.ts:45-51` e `codigo/src/telas/guardado/Guardado.tsx:165-171`.
- O total difere 1 centavo: R$ 75.693,44 em cima e R$ 75.693,45 na lista de bancos. Vi na tela.

### Imóveis, dentro da Carteira (nota 7)

- Entrega: caderno do aluguel e dinheiro na rua.
- Confunde: marcar contrato "Sim" escolhe sozinho 12/2027. Resultado: "renove para contar" e aluguel R$ 0 em 2029. Vi na tela. Código: `codigo/src/componentes/Imoveis.tsx:319`.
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

- Entrega: a simulação com o teto e o cofrinho do cruzeiro. A viagem posta no plano em Desejos entra no "pode gastar". Li no código: `codigo/src/componentes/useSeparacao.ts:93`.
- Confunde:
  - Guardar no cofrinho não muda o "pode gastar": a frase "Ainda dá R$ 9.625 este mês" ficou igual antes e depois. Vi na tela. Código: `codigo/src/componentes/CofrinhoDoCruzeiro.tsx:35`.
  - O teto de viagem só vale dentro da simulação, não para a viagem posta no plano. Li no código: `codigo/src/componentes/ViagemDaFamilia.tsx:276-329`.
  - A simulação não vira plano: é preciso digitar de novo em Desejos.

### Família (nota 7), Ajustes (nota 4) e Privacidade (nota 7)

- Ajustes não tem renda, salário, meta nem taxa. O único atalho é "Combinar quanto (nome) pode gastar por mês", que leva ao Planejamento. Li no código: `codigo/src/telas/ajustes/Ajustes.tsx:368`.
- Privacidade não mudou desde 22/11.

### Segurança e privacidade

- Quem ajuda na casa nunca viu dinheiro: 13 endereços testados, nenhum "R$". Vi na tela. Código: `codigo/src/lib/rotas.ts:51`.
- A filha só vê o que é dela.
- O olho fechado esconde os valores em reais, mas deixa passar:
  - porcentagens na Projeção ("11,8% abaixo do planejado"). Vi na tela. Código: `codigo/src/lib/projecaoRitmo.ts:81-86`.
  - frases de situação ("atrasado há 13 dias", "Passou do combinado"). Vi na tela.
- Sair da conta não desliga o aviso das 19h no celular. Li no código: `codigo/src/api/real.ts:275`.
- Fotos de rosto não têm como apagar. Li nas mudanças do banco; nada rodou no banco.

### Celular (375 de largura)

- Sem defeito: nenhuma rolagem para o lado, o menu cabe, o tema escuro funciona.
- A cena 3D aparece em 8 das 13 telas e empurra o número principal para baixo. No Planejamento ele fica atrás da barra. Vi na tela.
- Sem internet, abrir uma tela nova derruba o app de exemplo. Vi na tela; no app publicado não foi verificado.

### As conferências automáticas do app

- O app tem conferências automáticas, que rodam sozinhas e acusam erro de conta ou de tela. Foram todas rodadas.
- 1.978 passaram. 281 pararam por falta de tempo, porque o computador estava ocupado com os outros leitores. Nenhuma apontou defeito no app.
- As quatro mais lentas foram rodadas de novo, uma por vez. Três passam inteiras (Mesa de decisões 15 de 15, Rumo a 2029 37 de 37, Escritório 134 de 134).
- A quarta confere o olho fechado em 63 telas de uma vez. Sozinha, passa em 91 segundos, de um limite de 120. Junto das vizinhas, com o computador ocupado, estoura o tempo e derruba outras dez.
- "Quanto de 2029 está coberto" tem duas contas dentro do app. A tela usa uma, que no teste deu 71,46%. A outra não aparece em tela nenhuma, deu 57,76%, e é a que o arquivo principal de conferências mais olha (18 vezes). É a decisão 7. Li no código: `codigo/src/componentes/RumoA2029.tsx:82` e `codigo/src/lib/rumo2029.ts:323`.
- O miolo da conta da tela é conferido em outros 6 arquivos. Ela não está sem proteção.
- O arredondamento erra 1 centavo: R$ 10,075 vira R$ 10,07. O certo é R$ 10,08. Li no código: `codigo/src/lib/formato.ts:26-28`.
- Para quem programa: a checagem de tipos passou; os avisos do verificador estão em 194, no limite de 194; o Anotar cresceu para 1.219 linhas.

### O que mudou desde a análise de 22/11/2026

- Novo: a aba Projeção inteira (09 a 11/12), a Mesa de decisões e o "Testar 2029" (23/12), o salário entrando na conta até 2029 (22/11), a fila de desejos e a viagem da família (23/12).
- Igual: o Início, a Privacidade, as letras quebradas na folha da aplicação e o arredondamento de centavos.
- A aba Viagens foi criada em 03/12 e deixou de ser aba em 23/12. As viagens continuam no app, dentro de Desejos e de Meu orçamento; a nota de Viagens acima é dessa parte.

## Parte 3. Simulação do caixa

Três famílias inventadas, três salários para cada uma. Nenhum número aqui é da família real.
As contas são as do próprio app: o plano foi chamado por fora, sem escrever conta nova.

### As três famílias

- Família Souza (aperto): entram R$ 12.000 por mês, contas de R$ 8.500, R$ 60.000 aplicados e R$ 3.000 em conta.
- Família Lima (equilíbrio): entram R$ 25.000, contas de R$ 14.000, R$ 400.000 aplicados e R$ 10.000 em conta.
- Família Prado (folga): entram R$ 45.000, contas de R$ 15.000, R$ 7.500.000 aplicados, R$ 30.000 em conta e um apartamento alugado por R$ 3.500 (no plano entram R$ 1.972 por mês, depois de custos, meses vazios e imposto).
- "Salário" é quanto cada um dos dois adultos tira por mês. Baixo, médio e alto:
  - Souza: R$ 1.000, R$ 1.750 e R$ 2.500.
  - Lima: R$ 3.000, R$ 4.500 e R$ 6.000.
  - Prado: R$ 5.000, R$ 8.000 e R$ 11.000.
- A ordem do mês é a sua: entrou dinheiro, saem as contas, sai o salário de cada um, o resto é guardado.
- O app não tem "salário que sai". Na simulação ele entrou como parte do limite do mês, que é o que o app tem de mais perto.

### O que a simulação mostrou

1. Cada R$ 1.000 a mais de salário por pessoa tira cerca de R$ 182,31 por mês da renda de 2029. Vale igual nas três famílias. Duas contas diferentes do app chegam ao mesmo número, com 1 centavo de diferença.
2. O mesmo R$ 1.000 também aumenta o gasto de 2029 em R$ 2.173,60 por mês. Somando, o que falta em 2029 cresce R$ 2.355,91 por mês.
3. Só a família Prado fecha 2029. O app conta o gasto de 2029 com uma folga de 10%, a margem de segurança. Com a margem, o maior salário que fecha é R$ 6.348,14 por pessoa. Sem a margem, R$ 7.542,09.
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

Todos os "faltam" e "sobram" abaixo são sem a margem de segurança.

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
- Um ponto que o app não explica na tela: ele corrige o gasto pela inflação de dois jeitos.
  - O limite do mês sobe todo janeiro. O gasto de 2029 não leva o reajuste de janeiro de 2029.
  - No exemplo da Família Prado: dezembro de 2028 custa R$ 33.852,78 e janeiro de 2029 entra na conta por R$ 33.690,80. Fica R$ 161,98 mais barato.
  - Se levasse o reajuste de janeiro, seriam R$ 35.206,89, que é 4,5% a mais.
  - É a decisão 3. Prova: `codigo/src/lib/futuro/f8_reajuste.ts:23` e `codigo/src/lib/futuro/f3_necessario.ts:20-31`.

### Conferência da tela: onde o cliente faz conta de cabeça

A Família Lima foi cadastrada na tela do app de exemplo, como família nova. A tela quase bate com a simulação (R$ 499.538,16 contra R$ 501.581,30 em dez/2028); a diferença vem dos juros e da inflação que o exemplo usa.

1. Saldo de hoje: a tela mostra "Total aplicado R$ 400.000,00" e, longe, "Saldo em conta R$ 10.000,00". Falta a soma.
2. Quanto vai render este mês: o número está dentro de um "Por quê?" fechado, no Guardado.
3. Quanto rendeu em cada mês até 2028: a tela só mostra "jan/27 entra R$ 25.000 R$ 414.197,49".
4. Quanto sai por mês: não aparece. É preciso somar os limites e corrigir pela inflação de janeiro.
5. Contas, salário de cada um e guardado, em separado: nenhuma tela mostra.
6. Quanto pode gastar no mês: sete respostas, em seis valores. R$ 562,50 (hoje, no Início); R$ 4.500 (resta do limite de cada um); R$ 26.000 (no Início e de novo no Guardado); R$ 23.000 (Carteira); R$ 22.000 (Gastos); R$ 2.000 (sobra prevista, no Planejamento). Duas delas não mudam quando o salário muda e passam da renda da família.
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
- Aplicação com taxa vazia ou zero não salva. A tela manda "Deixe 100". Na hora de salvar, não existe a opção "falta informar".

### Mês a mês de 2027

A lista completa, mês por mês, dos nove casos está no Anexo, no fim. O resumo dela:
- Souza: no salário baixo o saldo sobe o ano todo. No médio e no alto cai todo mês.
- Lima: o saldo sobe nos três salários em 2027. No alto, só sobe porque o guardado rende.
- Prado: o saldo sobe nos três salários.

## Parte 4. Recomendações, em ordem

Cinco especialistas deram 25 recomendações. Cada um fez um papel: planejador financeiro, desenhista de telas, programador, o papel da Andreza (usa no celular) e o papel do Galdino (confere previsto contra realizado). Nenhuma pessoa de verdade foi consultada.

Um sexto leitor tentou derrubar as dez mais fortes:
- Nenhuma passou sem ajuste.
- Uma caiu ("Pode gastar: um nome para cada número"). No lugar dela entrou a primeira da reserva, que é a recomendação 2.
- Duas eram a mesma conta e viraram uma só, a recomendação 7.
- Sobraram nove, encolhidas ou corrigidas.
- Depois, um conferente procurou cada uma no app. Nenhuma existe inteira. Todas aperfeiçoam algo que já existe, e a linha "Já existe?" diz o quê.
- Todas mexem em tela ou em frase que a família lê. Nenhuma muda o app sem o seu "pode".

A ordem põe na frente o que é pequeno e o que avisa antes, com mês e valor.

Uma palavra que aparece várias vezes: "margem de segurança". Na conta de 2029 o app soma 10% ao gasto, como folga. "Fecha com a margem" quer dizer: a renda cobre o gasto mais esses 10%.

### 1. "Não chegou" em vez de zero

- Problema: quando um dado não chega, o app põe zero no lugar e faz a conta assim mesmo. A família vê um número errado com cara de certo. A sua regra diz: aplicação sem taxa é "falta informar", nunca 0%.
- Prova:
  - Li no código: aplicação sem a taxa do dia, ou sem o "% do CDI", entra com taxa zero. `codigo/src/lib/futuroReceitas.ts:339-344`.
  - Rodei (teste forçado, sem a taxa do dia): a renda de 2029 do exemplo cai de R$ 5.785,90 para R$ 4.910,61 por mês.
  - Rodei: no mesmo caso, a frase do salário da gordura diz "Este mês ele rende R$ 0". `codigo/src/lib/guardado.ts:311-315`.
  - Limite da prova: pela tela a taxa não fica vazia (o campo vem com 100). O zero entra quando a taxa do dia não chega, ou por dado antigo. No plano de 2029 ele só pesa em aplicação com data de resgate.
- Já existe? Em parte. O jeito certo já aparece em quatro lugares:
  - a lista "A confirmar" do plano, que já avisa "taxa de hoje das aplicações (ainda não chegou)" (`codigo/src/lib/futuroReceitas.ts:332`);
  - o Guardado, que já escreve "Ainda sem a taxa dos bancos de hoje." (`codigo/src/telas/guardado/Guardado.tsx:518`);
  - a Carteira, que já escreve "Falta informar quanto custa um mês protegido".
  - O que falta: a conta parar de usar o zero, e a frase do salário da gordura parar de dizer "rende R$ 0".
- O que fazer:
  1. Aplicação sem taxa: "Falta informar a taxa da aplicação do Banco X (R$ 300.000). Por enquanto a conta usa a taxa geral da família."
  2. Sem a taxa do dia: "Ainda sem a taxa de hoje. Sem ela não dá para dizer quanto rende este mês."
- Tamanho: pequeno.
- Efeito em 2029: no teste, R$ 875,29 por mês de renda que somem da conta sem a família saber por quê.
- Avisa antes? Em parte. Diz o nome da aplicação e o valor antes de o número sair errado. Não diz mês.

### 2. A fatura avisa antes, com dia e valor

- Problema: um dos avisos da fatura chega tarde e sem número. É o que aparece no Início e nos avisos do app.
- Prova:
  - Li no código: esse aviso só nasce de 0 a 3 dias antes do vencimento, com o texto "Sua fatura vence em breve. Já pagou?". `codigo/src/lib/insights/motor.ts:95-102`.
  - Vi na tela (Cartões): "Aceita compras até o dia 3, quando fecha." Não diz o mês nem quantos dias faltam.
  - Vi na tela: "Próximas 6 faturas" vai de dez/26 a mai/27. Uma compra em 6 vezes feita hoje termina em jun/27: a última parcela não aparece.
- Já existe? Em parte, e mais do que parece:
  - no Escritório, o funcionário do cartão já fala da fatura com valor, dia da semana e data;
  - o celular já avisa na véspera, sem valor;
  - o Início já mostra "Faturas a pagar" com o total (`codigo/src/telas/inicio/ResumoFamilia.tsx:59-75`), e Cartões já mostra "Fecha dia N · Vence dia M" (`codigo/src/telas/cartoes/Cartoes.tsx:169-170`).
  - O que falta: o aviso do Início nascer antes e com dia e valor, e a lista ir até a última parcela.
- O que fazer:
  1. No Início e no alto de Cartões, uma frase por cartão: "Nubank fecha em 03/01, daqui a 11 dias. Hoje está em R$ 1.245. Vence 10/01."
  2. No dia em que fecha: "A fatura do Nubank fechou em R$ 1.245. Vence 10/01."
  3. A lista de faturas vai até a última parcela. Nenhuma fatura sai da lista.
  4. O aviso do celular continua sem valor, como é hoje. O valor só aparece dentro do app e some com o olho fechado.
- Tamanho: pequeno. O aviso novo entra como tipo novo, sem mexer na frase de hoje.
- Efeito em 2029: nenhum na conta. O ganho é no mês: a família vê a fatura 11 dias antes de fechar, com o valor.
- Avisa antes? Sim: dia do fechamento, dia do vencimento e valor.

### 3. A compra parcelada mostra o que faz em cada mês

- Problema: a pessoa parcela e a tela fala das parcelas, mas não do que sobra do limite dela em cada mês. E o botão diz uma coisa errada.
- Prova:
  - Vi na tela (celular): R$ 1.200 em 6 vezes. A folha diz "R$ 1.200 em 6 parcelas de R$ 200, de jan/27 a jun/27. Neste mês não conta nada." O botão diz "R$ 0 fica devendo neste mês, não muda", numa pessoa que já deve R$ 389 no mês.
  - Vi na tela: só indo ao Início apareceu "Janeiro começa com R$ 4.511" (antes, R$ 4.711).
  - Li no código: a frase do efeito só fala do mês de hoje. `codigo/src/telas/lancar/parcelamento.ts:22-26`.
- Já existe? Em parte:
  - a folha já diz as parcelas e de que mês a que mês vão, antes de salvar (`codigo/src/telas/lancar/Lancar.tsx:766-769`), e o aviso de depois repete a frase, com Desfazer (`:377-388`);
  - Cartões já tem "E se eu comprar?", com a lista mês a mês.
  - O que falta: na hora de anotar, o que sobra do limite em cada mês; o botão certo; e o efeito em 2029, que hoje só aparece na compra à vista.
- O que fazer, primeira fase:
  1. Na folha do Anotar, a linha de janeiro, que o app já sabe: "Janeiro começa com R$ 4.511 (era R$ 4.711)."
  2. O botão passa a dizer: "continua devendo R$ 389 em dezembro".
  3. A frase "tira R$ 4,66 por mês da renda de 2029" aparece também na compra parcelada.
  4. Olho fechado esconde tudo. Quem ajuda na casa não vê nada disso.
- Segunda fase (com quanto cada mês começa, de fevereiro em diante): pede mudança no banco de dados. Só rascunho, e com o seu "pode".
- Tamanho: médio na primeira fase. Grande com a segunda.
- Efeito em 2029: pelo número do próprio app, R$ 1.200 fora do combinado tiram R$ 4,66 por mês da renda de 2029. Hoje essa frase some quando a compra é parcelada.
- Avisa antes? Sim: mês e valor, antes de salvar.

### 4. Trocar o conselho "Guardar a mais por mês R$ 172.584,64"

- Problema: quando a conta de 2029 não fecha, o app sugere guardar um valor que a família não tem como guardar. Quem lê deixa de acreditar no painel.
- Prova:
  - Vi na tela (Planejamento de exemplo): "Guardar a mais por mês R$ 172.584,64", na mesma tela de "Sobra prevista da família no mês R$ 1.700".
  - Li no código: o texto nasce em `codigo/src/lib/rumo2029.ts:65`. A frase irmã, "Fecha guardando ... por mês até 12/2028", está em `codigo/src/componentes/Linha2028.tsx:58`.
  - Rodei: na Família Lima, a conta sugere guardar R$ 302.764,36 por mês. Sobram de verdade R$ 424,21.
  - Vi na tela: "fica devendo ... pro caixa" é só a reserva abaixo de 6 meses. Uma família com R$ 54.156,78 aparece "devendo" R$ 24.469,02.
- Já existe? Em parte. A Mesa "Quais decisões fecham 2029?" já acha o menor conjunto de decisões que fecha a conta. E o plano já troca "guardar" por "cortar" quando faltam menos de 6 meses (`codigo/src/lib/futuro/f9_falta.ts:55-59`). Falta a mesma troca quando o valor não cabe na sobra.
- O que fazer:
  1. Quando o "guardar por mês" for maior que a sobra do mês: "Guardar não resolve: não cabe na sobra de R$ 1.700. Veja quais decisões fecham 2029." E leva à Mesa.
  2. "Fica devendo pro caixa" vira: "A reserva de 6 meses está R$ 24.469 abaixo do combinado. Vocês têm R$ 54.156."
- Tamanho: pequeno. Troca frase que as conferências automáticas olham: pede o "pode".
- Efeito em 2029: nenhum na conta. Hoje a tela manda guardar R$ 172.584 por mês. Com a troca, manda para as decisões que fecham 2029.
- Avisa antes? Não. Conserta um conselho errado que está à vista hoje.

### 5. O mês na ordem que você definiu, fora do "plano antigo"

- Problema: a lista com o saldo mês a mês até dezembro de 2028 está atrás da porta "Ver o plano antigo". Cada mês mostra só "entra R$ X" e o saldo. Quando o saldo cai, a linha continua dizendo só "entra".
- Prova:
  - Vi na tela (exemplo): "nov/27 · entra R$ 16.000 · R$ 142.160,11" e, em seguida, "dez/27 · entra R$ 16.000 · R$ 118.946,12". O saldo caiu R$ 23.213,99 num mês que só diz "entra".
  - Vi na tela (celular): a porta fica a sete telas de rolagem do alto.
  - Li no código: a porta em `codigo/src/telas/planejamento/Parametros.tsx:272-274`; a linha do mês em `codigo/src/componentes/Linha2028.tsx:181-187`.
- Já existe? Em parte. Há outras três listas de meses, e nenhuma mostra o saldo na sua ordem:
  - "Detalhe mês a mês" na Projeção, com entradas e saídas (`codigo/src/telas/projecao/Projecao.tsx:125`);
  - "Próximos meses" no Planejamento (`codigo/src/telas/planejamento/Planejamento.tsx:330`);
  - "Ver cobertura mês a mês em texto", de 2029 a 2031 (`codigo/src/componentes/RumoA2029.tsx:477`).
  - A conta do plano já separa, em cada mês, o que rendeu, o que entrou e cada saída. É só tela.
- O que fazer:
  1. Uma segunda porta, no alto do Planejamento: "Mês a mês até dezembro de 2028". A porta antiga fica onde está, com tudo dentro.
  2. A lista começa no mês de hoje.
  3. Cada mês abre na sua ordem: começou com, entrou, contas da casa, cada um (pelo limite de cada um), guardado no mês, rendeu, saldo.
  4. Mês em que o saldo cai ganha a frase na cara: "saiu mais do que entrou; o saldo cai R$ 439,92".
  5. A lista nova usa a mesma conta do "Rumo a 2029", ou diz no título de qual conta é.
- Tamanho: médio. É tela: pede plano e o "pode". A lista numerada do que existe hoje atrás da porta (12 itens) está feita, e nada sai.
- Efeito em 2029: nenhum na conta. No exemplo, o saldo cai R$ 23.213,99 em dezembro de 2027 e a tela só diz "entra". Com a troca, a queda aparece com mês, valor e motivo.
- Avisa antes? Sim: o primeiro mês em que o saldo cai, e quanto.

### 6. Experimentar antes de salvar

- Problema: para saber o que acontece se o limite de cada um for outro, a pessoa tem de salvar de verdade, anotar no papel, salvar outro valor e subtrair.
- Prova:
  - Vi na tela: digitei 9.000 no limite, sem salvar. Nenhuma linha da tela mudou.
  - Li no código: depois de salvar, o aviso é "Limites salvos. O número de hoje já mudou.", com Desfazer. `codigo/src/telas/planejamento/Planejamento.tsx:177`. Não diz o que mudou.
  - Vi na tela (Família Lima cadastrada no exemplo): de R$ 4.500 para R$ 6.000 cada, "Caixa em dez/28" foi de R$ 499.538,16 para R$ 416.491,89. Os dois números nunca aparecem juntos.
- Já existe? Em parte. A Mesa de decisões já testa sem gravar e já tem "Guardar para comparar". Mas ela só testa reduções (gastar menos, guardar, vender, adiar). Aumentar o limite não cabe nela hoje.
- O que fazer:
  1. Uma decisão nova na Mesa: "mudar o limite de cada um", para cima ou para baixo.
  2. Perto dos campos de limite, a caixa "Se você salvar", com hoje e com a mudança: guardado em dez/2028, renda de 2029 e falta por mês.
  3. O aviso de depois passa a dizer o que mudou: "Salvo. Renda de 2029: era R$ 1.635, ficou R$ 1.363." O Desfazer continua.
- Tamanho: médio.
- Efeito em 2029: no exemplo, R$ 1.500 a mais para cada um custam R$ 83.046 em dez/2028 e R$ 272 por mês de renda de 2029. Hoje isso só aparece depois de salvar.
- Avisa antes? Sim: mostra o efeito antes de a mudança valer.

### 7. Até quanto cada um pode tirar, e o aviso com mês e valor

Esta espera a decisão 1 da Parte 5.

- Problema: quem quer saber "quanto cada um pode tirar por mês" não acha resposta. E há um segundo problema. No plano, o limite sobe com a inflação todo janeiro e a renda fica parada. Uma família que guarda um pouco passa a gastar mais do que entra, sem aviso.
- Prova:
  - Li no código: no plano, o gasto do dia a dia entra como uma saída só, a soma dos limites, sem separar por pessoa. `codigo/src/lib/futuro/f4_linha.ts:135-144`. O "Testar 2029" tem quatro controles e nenhum é o limite de cada um. `codigo/src/componentes/Resistencia2029.tsx:74-79`.
  - Rodei (Família Prado): 2029 fecha com a margem de segurança até R$ 6.348,14 por pessoa, e sem a margem até R$ 7.542,09.
  - Rodei (Família Lima, R$ 4.500 cada): guarda R$ 965 por mês em 2027. Em jan/2028 passa a faltar R$ 116,58 por mês; em 2028 inteiro, R$ 1.398,96. O saldo não cai, porque o guardado rende R$ 3.231,15 no mês e cobre.
  - Vi na tela: nesse caso o app diz "A gordura fica inteira até 12/2028".
- Já existe? Em parte:
  - "Quanto cabe?" responde pelo gasto total da família em 2029, não por pessoa (`codigo/src/lib/resistencia2029.ts:83-91`);
  - a frase sobre a gordura só aparece quando o saldo cai;
  - a busca "o maior valor que ainda passa" já existe, feita para a viagem (`codigo/src/lib/viagemDaFamilia.ts:31-42`), e pode ser reaproveitada.
  - O que falta: a resposta por pessoa, e o aviso olhando para a frente.
- O que fazer:
  1. Sem campo novo. Ao lado dos limites que já existem, as linhas que valem para aquela família: "Até R$ 6.348 cada: 2029 fecha com a margem."
  2. Quando nenhum valor fecha 2029: "Nenhum valor fecha 2029 hoje. Mesmo com zero para cada um, faltam R$ 12.752 por mês."
  3. O aviso, com 12 meses de antecedência: "A partir de jan/2028 o que entra deixa de cobrir o mês. A diferença (R$ 117 por mês) sai do que o guardado rende. Até dezembro de 2028 são R$ 1.399."
  4. A frase diz no que se apoia: "se o limite subir com a inflação e a renda não".
  5. Só o casal vê. Olho fechado esconde.
- Tamanho: médio.
- Efeito em 2029: direto. Cada R$ 1.000 a mais por pessoa tira cerca de R$ 182 por mês da renda de 2029 e aumenta em R$ 2.355,91 o que falta por mês.
- Avisa antes? Sim. É a que mais avisa: mês, valor por mês e total até dezembro de 2028.

### 8. Depois de 2029: o mês em que o dinheiro acaba

- Problema: depois de dezembro de 2028, o app diz o ano em que o dinheiro acaba, mas não o mês. "Não fecha" é a mesma palavra para quem quebra em 5 meses e para quem aguenta décadas. E dinheiro certo marcado para depois de 2028 fica fora da conta.
- Prova:
  - Li no código: a frase só dá o ano, "Encolhe até acabar por volta de (ano)". `codigo/src/componentes/Resistencia2029.tsx:104-111`. A conta mede de 12 em 12 meses.
  - Rodei: Souza acaba em maio de 2029; Lima em setembro de 2030; Prado "não fecha" por R$ 1.078,79 por mês, mas em 16 anos o guardado só cai de R$ 9.359.331,15 para R$ 9.071.660,36.
  - Rodei: R$ 300.000 certos em março de 2029 não mudam nada na conta. Li no código: `codigo/src/lib/futuro/f4_linha.ts:171`.
- Já existe? Em parte:
  - o gráfico, a frase do ano e a palavra "Estimativa";
  - "Quando cobre", com a lista de 2029 a 2031 (`codigo/src/componentes/RumoA2029.tsx:432-486`);
  - a tela de rendas já separa o dinheiro certo que chega "Depois de dezembro de 2028" (`codigo/src/telas/planejamento/Recebimentos.tsx:456`).
  - O que falta: o mês em que acaba, e avisar junto do resultado que aquele dinheiro não entrou na conta.
- O que fazer, primeira parte:
  1. Trocar "por volta de 2031" por mês e ano: "Acaba em setembro de 2030. Depois faltam R$ 24.996 por mês."
  2. Avisar ao lado do resultado: "Há R$ 300.000 marcados para depois de 2028 que esta conta não usa."
- Segunda parte (fazer esse dinheiro entrar na conta): mexe no plano e nas conferências dele. Só com o "pode".
- Tamanho: pequeno na primeira parte. Grande na segunda.
- Efeito em 2029: a primeira parte não muda a conta. A segunda muda: hoje R$ 300.000 certos em 2029 valem zero.
- Avisa antes? Sim: mês e ano em que o dinheiro acaba.

### 9. Na Projeção, a reserva de emergência não some depois de decidida

- Problema: a melhor previsão do app sobre a reserva ("já está abaixo; coberta a partir de tal mês") só aparece na Projeção enquanto a decisão está "em aberto". Depois de decidida, o bloco sai da tela, bem na hora em que a regra passa a valer.
- Prova:
  - Vi na tela (Projeção de exemplo): "R$ 120.000 · já está abaixo hoje (faltam R$ 52.898); coberta a partir de jan/2027".
  - Li no código: a tela só mostra decisão em aberto. `codigo/src/telas/projecao/Decisoes.tsx:22`. A conta do mês em que a reserva fica abaixo está em `codigo/src/lib/projecaoDecisoes.ts:118-129`.
- Já existe? Em parte. A Carteira já tem um cartão fixo da reserva: "A reserva aguenta N de 6 meses", com o que pode sacar hoje e o que está travado (`codigo/src/componentes/MapaCarteira.tsx:79-150`). Ele fala de hoje. O que olha para a frente só existe na Projeção, e some.
- O que fazer:
  1. Na Projeção, decisão decidida vira um cartão fixo, "Reserva de emergência", no mesmo lugar, com a data da decisão.
  2. O cartão diz sempre o combinado, quanto há hoje, quanto falta e desde quando fica coberta.
  3. A medida é a mesma da Carteira, e o cartão diz qual (decisão 4 da Parte 5).
  4. Se o Caixa da Família não chegar, o cartão diz "não chegou". Não fica mudo.
- Tamanho: médio.
- Efeito em 2029: nenhum na renda. No exemplo, a reserva está R$ 52.898 abaixo do combinado. Com o cartão fixo, isso fica à vista até jan/2027, quando cobre.
- Avisa antes? Sim, quando o dado do Caixa existe.

### A que caiu

"Pode gastar: um nome para cada número."
- O problema é real: sete respostas para a mesma pergunta.
- Caiu porque mexe em 87 lugares de 48 arquivos, na tela Início aprovada e em frases que você pediu em 22/11.
- Volta depois da decisão 1 da Parte 5, como troca de frase, uma de cada vez.

### As que ficaram na reserva

Têm prova e ficam para depois das nove:
- Fechamento do mês com lista (papel do Galdino). Já está planejado como "Reunião do Mês" (`docs/ANALISE-DO-TIME.md:64`) e você já escolheu um "Fechamento do mês" para Gastos. Juntar, não repetir.
- Uma régua só para a inflação (planejador). A troca mexe nas conferências do plano. A frase "esta conta supõe que o dinheiro rende 4% ao ano acima da inflação" é pequena e pode ir antes.
- Uma conta só para "quanto de 2029 está coberto" (programador). É a decisão 7.
- Uma régua só para "quantos meses o dinheiro aguenta" (programador). O "fôlego em meses" que está na fila viraria mais uma conta: fazer já com a mesma da Carteira.
- Dividir a conferência das 63 telas (programador). Mexe em conferência automática: pede o "pode".
- Centavos exatos (programador): R$ 100,01 em 2 parcelas soma R$ 100,02. Já está planejado (`docs/ANALISE-DO-TIME.md:70`).
- Placar em porcentagem no alto da Projeção, os dois mundos lado a lado e o número com data (papel do Galdino).
- O Início responde às cinco perguntas, e um nome só para o limite (desenhista).
- Um número só para "passou", colar extrato diz o efeito antes de salvar, e folha da casa com data e valor (papel da Andreza).

### O que cada recomendação pede antes de andar

- Podem começar pelo plano, sem esperar decisão: 1, 2, 3, 4, 5, 6, 8 (primeira parte) e 9.
- Espera a decisão 1: a 7.
- A 6 vem antes da 7: a caixa "Se você salvar" é onde a 7 aparece.
- A 5 vem antes da 7: a lista mês a mês é para onde o aviso aponta.

## Parte 5. Decisões que são suas

São dez. Cada uma vem com o que você já disse, um exemplo em reais e o efeito de cada opção.
O painel clicável que acompanha este relatório tem um cartão por decisão, com um campo para a sua visão.
Todos os exemplos usam famílias inventadas ou a família de exemplo do app.
Duas perguntas não estão aqui porque você já respondeu: a reserva é de 6 meses (23/12), e a parcela em 2029 cabe no gasto do mês (24/12). A fila do projeto (`docs/FILA.md:54`) ainda lista a segunda como aberta.

### 1. O "salário da gordura" continua podendo pagar o mês, ou nem ele sai do guardado?

- O que você já disse: Em 22/11: "mesmo tirando da gordura, não era da gordura, era do lucro da gordura". Ou seja: uma parte do que o guardado rende pode ser gasta; o guardado, não. O app chama essa parte de salário da gordura, e é a regra que ele segue. Em 23/12: dinheiro aplicado não se mexe; só sai o extra do mês.
- Exemplo: Família Lima: entram R$ 25.000 por mês. Os limites somam R$ 23.000. O guardado rende cerca de R$ 3.200 por mês. Desses, o app libera perto de R$ 1.000 como salário da gordura; o resto fica para cobrir a inflação.
- Opção A, continua valendo: o salário da gordura pode pagar o mês: A tela segue dizendo "Pode gastar sem tocar na gordura R$ 26.000", mais do que os R$ 25.000 que entram. Se a família gastar os R$ 26.000, e não os R$ 23.000 dos limites, a renda de 2029 cai cerca de R$ 272 por mês.
- Opção B, nem ele sai: só o extra do mês: "Pode gastar no mês" vira a soma dos limites: R$ 23.000. O app avisa 12 meses antes: "A partir de jan/2028 faltam R$ 117 por mês." Os R$ 26.000 continuam na tela, com o nome "teto do mês antes de tirar do guardado". A renda de 2029 fica como está no plano.
- Destrava a recomendação 7 e os nomes de "pode gastar". A sugestão segue a sua regra mais nova.
- Sugestão da consultoria: a B. A decisão é sua.

### 2. A renda de vocês sobe com a inflação até 2028, ou fica parada?

- O que você já disse: Nada sobre isto. Hoje o plano faz o limite subir todo janeiro e deixa a renda parada.
- Exemplo: Família Lima: R$ 25.000 por mês.
- Opção A, parada, como é hoje: Dezembro de 2028 fecha em R$ 501.581,30. A partir de jan/2028 o mês passa do que entra.
- Opção B, sobe com a inflação: Dezembro de 2028 fecha em R$ 545.579,64. Nenhum mês passa do que entra.
- Opção C, escolho renda por renda: O app pergunta em cada uma: "Este valor sobe com a inflação todo ano?" Aluguel costuma subir; retirada de empresa, nem sempre. O resultado fica entre os dois números acima.
- Sugestão da consultoria: a C. A decisão é sua.

### 3. Quanto a família vai gastar em janeiro de 2029?

- O que você já disse: Nada sobre isto. Hoje o gasto de 2029 entra na conta um pouco menor que o limite de dezembro de 2028.
- Exemplo: Família Prado: o limite de dezembro de 2028 é R$ 33.852,78.
- Opção A, como é hoje: A conta usa R$ 33.690,80. Faltam R$ 1.078,79 por mês.
- Opção B, igual a dezembro de 2028: R$ 33.852,78. Faltam R$ 1.240,77 por mês.
- Opção C, com o reajuste de janeiro: R$ 35.206,89. Faltam R$ 2.594,88 por mês, e o dinheiro que a família precisa ter guardado sobe R$ 509.417,09.
- Trocar mexe nas conferências automáticas do plano: pede o seu "pode".
- Sugestão da consultoria: a B. A decisão é sua.

### 4. A Projeção passa a medir a reserva como a Carteira já mede?

- O que você já disse: A reserva é de 6 meses (23/12). E a Carteira já conta só o que dá para sacar hoje; o que está travado até vencer não conta (plano da Carteira, 23/12).
- Exemplo: Família de exemplo do app: reserva de R$ 120.000. A Projeção compara com todo o guardado e diz "faltam R$ 52.898".
- Opção A, sim, a mesma medida da Carteira: A Projeção passa a contar só os R$ 47.139,50 que dá para sacar hoje: faltam R$ 72.860,50. Um número só nas duas abas, e o aviso toca mais cedo.
- Opção B, não, cada aba com a sua: A Projeção segue contando os R$ 67.102 guardados: faltam R$ 52.898. A Carteira segue com o dinheiro livre. Dois números para a mesma reserva.
- Sugestão da consultoria: a A. A decisão é sua.

### 5. Quem manda no número de dezembro de 2028: o Caixa da Família ou a Central?

- O que você já disse: A previsão real é a do Caixa da Família, e a Central já lê a da nuvem na aba Projeção. Em 08/12 o Galdino propôs o Caixa como dono do número, com a Central lendo.
- Exemplo: App de exemplo: dezembro de 2028 é R$ 1.191.283,51 na Projeção (Caixa) e R$ 150.518,90 no Planejamento (Central).
- Opção A, o Caixa manda: Vale o R$ 1.191.283,51. O Planejamento passa a dizer que o número dele só conta o que foi anotado na Central. O que a família anota na Central não corrige o plano.
- Opção B, a Central manda: Vale o número da Central, depois que imóveis e dívidas forem cadastrados nela. Trabalho grande, e pede mudança no banco de dados.
- Opção C, ficam os dois: Projeção R$ 1.191.283,51 e Planejamento R$ 150.518,90, com uma frase explicando por que diferem. A dúvida continua na tela.
- Sugestão da consultoria: a A. A decisão é sua.

### 6. O que o Galdino vê dentro da Central?

- O que você já disse: O papel dele você definiu em 09/12: colchão, checklist com a Andreza e previsto contra realizado em porcentagem. Hoje não existe lugar no app para ele conferir.
- Exemplo: No fechamento de dezembro ele veria "Saiu R$ 9.934,60" e cada linha ("Salão R$ 210").
- Opção A, vê tudo, como adulto do casal: Fecha o mês sozinho. Vê cada gasto de cada pessoa.
- Opção B, vê só os totais e a lista do fechamento: Confere sem ver gasto por gasto. Pede um tipo novo de acesso (login e privacidade).
- Opção C, não entra: A Andreza fecha e manda o resumo. Continua indo e voltando por fora.
- A consultoria não sugere opção aqui: é sobre quem vê o quê na sua casa.

### 7. Qual conta vale para "quanto de 2029 está coberto"?

- O que você já disse: Nada sobre qual conta vale. O app tem duas.
- Exemplo: R$ 1 milhão aplicado, aluguel de R$ 4.000 e mais R$ 2.000 por mês de renda certa (dinheiro que entra todo mês em 2029 sem depender do guardado).
- Opção A, a que a tela mostra hoje: Os R$ 2.000 entram, e o gasto conta com a margem de segurança de 10%. A tela diz "cobre 71%, faltam R$ 3.342 por mês".
- Opção B, a outra: Os R$ 2.000 não entram, e o gasto vai sem a margem. A tela diria "cobre 58%, faltam R$ 4.657 por mês".
- Escolhida uma, a outra sai do app, e as conferências automáticas passam a vigiar o número que a família vê. Esse acerto mexe em conferência: vai num "pode" separado.
- Sugestão da consultoria: a A. A decisão é sua.

### 8. Quando um mês estoura, o estouro desconta do mês seguinte?

- O que você já disse: Nada sobre isto.
- Exemplo: Família de exemplo: o combinado é R$ 5.500 por mês. Novembro passou R$ 517. Até 23/12 saíram R$ 5.372.
- Opção A, desconta: Dezembro só tem R$ 4.983. A tela diz "passou R$ 389". É o que o número grande do Início já faz.
- Opção B, não desconta: Dezembro tem os R$ 5.500 cheios. A tela diz "ainda sobram R$ 128". Mais leve, mas esconde a dívida de novembro.
- Hoje o Início mostra as duas contas, uma embaixo da outra, e elas não combinam.
- Sugestão da consultoria: a A. A decisão é sua.

### 9. Os R$ 350 por mês da folha da casa saem do "pode gastar" da Casa?

- O que você já disse: Em 23/11 você pediu que o separado para as contas do ano (IPTU, IPVA) já saia do que dá para gastar. Sobre o 13º de quem ajuda na casa, nada.
- Exemplo: Família de exemplo: a Casa tem R$ 1.975,30 livres hoje. A folha pede "guardar R$ 350 por mês".
- Opção A, só aviso com data e valor: O livre da Casa continua R$ 1.975,30, e o 13º aperta dezembro.
- Opção B, separa R$ 350 todo mês: O livre da Casa cai para R$ 1.625,30, e o 13º já está guardado quando chegar. É o mesmo jeito das contas do ano.
- Sugestão da consultoria: a B. A decisão é sua.

### 10. Quanto o dinheiro rende acima da inflação, na conta de 2029?

- O que você já disse: Nada sobre isto. O app usa 4% ao ano acima da inflação, e a família pode mudar esse número no Planejamento.
- Exemplo: Família Prado: com 4%, a renda de 2029 é R$ 32.612,01 por mês.
- Opção A, fica 4%: Nada muda na tela.
- Opção B, outro número, mais prudente: Com 3,5%, a renda de 2029 cai para R$ 28.841,69: são R$ 3.770,32 a menos por mês. É mais do que toda a margem de segurança, que vale R$ 3.171,88.
- Opção C, o app mostra sempre os dois: Ao lado da renda de 2029: "com 4%: R$ 32.612" e "com 3,5%: R$ 28.842".
- A consultoria não sabe dizer qual número é o certo. Só mostrou quanto ele pesa.
- Sugestão da consultoria: a C. A decisão é sua.

## Respostas do dono às dez decisões (24/12/2026)

O dono respondeu "valem as dez" às opções abaixo. Nenhuma muda o app sozinha: cada mudança ainda pede o "pode" dele.

1. Salário da gordura: opção B. Nem ele sai do guardado; só o extra do mês.
2. Renda e inflação até 2028: opção C. Escolhe renda por renda.
3. Gasto em janeiro de 2029: opção B. Igual a dezembro de 2028.
4. Reserva na Projeção: opção A. A mesma medida da Carteira.
5. Quem manda no número de dezembro de 2028: opção A. O Caixa da Família manda.
6. O que o Galdino vê: opção B. Só os totais e a lista do fechamento.
7. Conta de "quanto de 2029 está coberto": opção A. A que a tela mostra hoje.
8. Mês que estoura: opção A. Desconta do mês seguinte.
9. Os R$ 350 da folha: opção B. Separa todo mês.
10. Rendimento acima da inflação: opção C. O app mostra sempre os dois (4% e 3,5%).

## O que não foi verificado

- O app publicado e o banco real: este trabalho não podia tocar neles. Tudo aqui é do app de exemplo e de famílias inventadas.
- Um celular de verdade e leitor de tela: o celular foi um navegador sem janela, com 375 de largura.
- As conferências automáticas inteiras, num computador livre. Com o computador ocupado, 281 pararam por falta de tempo; nenhuma apontou defeito.
- Se a conferência das 63 telas passa inteira num computador livre. Sozinha, ela passou em 91 segundos, de um limite de 120.
- O que o Escritório fala sobre a fatura foi lido nos rascunhos do banco, não visto na tela.

## Anexo. Mês a mês de 2027, nos nove casos

Em todos os casos: "sai por mês" é contas mais dois salários, já com o reajuste de janeiro.
Cada linha mostra quanto o saldo mudou no mês (já com o rendimento) e o saldo no fim.
"Abaixo do piso" quer dizer: abaixo da reserva de 6 meses de gasto.

### Família Souza (aperto), salário baixo: R$ 1.000,00 por pessoa

- Entra por mês em 2027: R$ 12.000,00. Sai por mês em 2027: R$ 10.972,50.
- Entrou menos saiu, todo mês de 2027: R$ 1.027,50.
- Mês a mês:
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

- Entra por mês em 2027: R$ 12.000,00. Sai por mês em 2027: R$ 12.540,00.
- Entrou menos saiu, todo mês de 2027: -R$ 540,00.
- Mês a mês:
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

- Entra por mês em 2027: R$ 12.000,00. Sai por mês em 2027: R$ 14.107,50.
- Entrou menos saiu, todo mês de 2027: -R$ 2.107,50.
- Mês a mês:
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

- Entra por mês em 2027: R$ 25.000,00. Sai por mês em 2027: R$ 20.900,00.
- Entrou menos saiu, todo mês de 2027: R$ 4.100,00.
- Mês a mês:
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

- Entra por mês em 2027: R$ 25.000,00. Sai por mês em 2027: R$ 24.035,00.
- Entrou menos saiu, todo mês de 2027: R$ 965,00.
- Mês a mês:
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

- Entra por mês em 2027: R$ 25.000,00. Sai por mês em 2027: R$ 27.170,00.
- Entrou menos saiu, todo mês de 2027: -R$ 2.170,00.
- Mês a mês:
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

- Entra por mês em 2027: R$ 46.972,00. Sai por mês em 2027: R$ 26.125,00.
- Entrou menos saiu, todo mês de 2027: R$ 20.847,00.
- Mês a mês:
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

- Entra por mês em 2027: R$ 46.972,00. Sai por mês em 2027: R$ 32.395,00.
- Entrou menos saiu, todo mês de 2027: R$ 14.577,00.
- Mês a mês:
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

- Entra por mês em 2027: R$ 46.972,00. Sai por mês em 2027: R$ 38.665,00.
- Entrou menos saiu, todo mês de 2027: R$ 8.307,00.
- Mês a mês:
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

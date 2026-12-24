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

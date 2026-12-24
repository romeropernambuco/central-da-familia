# Quem paga 2029 (protótipo)

## O que é

Uma tela de estudo. Ela responde: em 2029, quem paga a família?
Fica fora do app. O app não usa nada desta pasta.
Todos os números e nomes são inventados e redondos (`dados.ts`).

## Quem pode ver

Só o casal. Quem ajuda na casa nunca vê dinheiro: recebe só o aviso "Esta tela é só do casal", sem valor e sem nome.
Com o olho fechado, somem todos os valores, os percentuais e também os nomes das fontes, das contas e das pessoas.

## O que a tela mostra, de cima para baixo

1. Quem paga a família em 2029? A resposta em frases e a frase das contas.
2. De onde vem. Um cartão por fonte. As incertas ficam separadas e não entram na conta.
3. De quem depende o mês. A fonte que mais pesa e o que falta se ela parar.
4. O ano mês a mês. Os 12 meses em lista. Tocar num mês abre o dia a dia.
5. Quem paga cada conta. No mês mais apertado, com a regra usada em letra pequena.
6. O que ainda falta informar. Uma lista só.

## O que usa (nenhuma conta é feita na tela)

- `lib/folha2029.ts`: `folha2029`, `fraseDasContas`, `CONVENCAO`, `lerContasFixas`.
- `lib/fontesDeRenda.ts`: `deQuemDependeOMes`, `LIMITE_DE_CONCENTRACAO`, tipo `FichaFonte`.
- `lib/formato.ts` (`reais`, `mesCurto`) e `lib/olho.ts` (`textoPrivado`, `valoresOcultos`).
- `componentes/escritorio/privacidade` (o mesmo olho dos outros protótipos).
- `componentes/painel-inicio/painel.css`: cores, letras, foco e toque de 44 px do Início.

Ficaram de fora, por pedirem os dados completos do plano, que este protótipo não monta:
`fichasDoPlano`, `fraseDaFicha`, `agendaDeMudancas`, `vencimentoParado`, `faltaInformar`, `custoDeEsperar`, `cadernoContraCadastro`.

## Como abrir

Ainda não tem endereço. O laboratório (`Propostas.tsx`) só abre pastas de uma letra e não foi alterado.
Hoje a tela é conferida pelo teste `proposta.test.ts`.

## O que falta o dono decidir

- A regra de quem paga cada conta (aluguel primeiro, guardado por último) está certa?
- O limite de 40% para "depende demais de uma fonte" serve?
- "Quem paga cada conta" mostra o mês mais apertado. É esse mês, ou o mês que a pessoa tocou?
- O dia a dia mostra todos os dias do mês. Quer só os dias em que entra ou vence alguma coisa?
- Os nomes das pessoas somem com o olho fechado. Pode ficar assim?
- Onde a tela entra no app: no Planejamento, ou numa aba própria?
- Pode registrar este protótipo no laboratório, para abrir no navegador?

## Plano curto para levar ao app (só anda com o "pode" do dono)

1. Trocar os dados inventados pelos de verdade: `fichasDoPlano(e, s, extras, diaDoAluguel)` para as fontes
   e a configuração `contas_fixas` lida com `lerContasFixas` para as contas.
2. Criar a tela em `telas/planejamento/` (por exemplo `QuemPaga2029.tsx`), copiando os blocos daqui.
   Nada de importar desta pasta.
3. Ligar o olho ao do app (`app/useOlho.ts`) e o papel à sessão. Guardar a rota em `app/rotas` só para o casal.
4. Guardar as fichas que a família informa (academias, energia solar, dinheiro emprestado).
   Isso pede mudança no banco: só rascunho em `banco/`, nunca aplicar sem o "pode".
5. Tratar leitura que falha com aviso e "tentar de novo".
6. Testes: papel sem acesso não recebe dado; olho fechado; "falta informar"; tocar no mês.
7. Prints em 1280 e 375, com valores visíveis e escondidos, e o relatório de entrega.

## O que não foi verificado

Ninguém viu esta tela num navegador ainda. As larguras 1280 e 375 foram pensadas no estilo
(a grade vira uma coluna sozinha), mas não foram medidas. Contraste e foco vêm do Início, sem nova medição.

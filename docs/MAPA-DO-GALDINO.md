# Mapa do Galdino — Central da Família

> Escrito em 09/12/2026, a pedido do Romero, para o Vinícius Galdino.
> É o combinado: o papel dele, onde trabalha, o que salva e até onde vai.
> Nada aqui é decisão minha nem dele. Quem decide é o Romero.
>
> **Este arquivo não traz valor em reais.** O repositório é público enquanto o Romero não o fechar, e a
> regra da casa é que dado real não sai do projeto. Os números ficam no Caixa da Família, na máquina do
> Romero, e vão para o Galdino por mensagem direta.

---

## 1. O papel do Galdino (definido pelo Romero em 09/12/2026)

1. **Ajustar quanto a família tem que ter na conta** (o colchão / reserva).
2. **Fazer o checklist com a Andreza.**
3. **Bater as finanças**, banco por banco.
4. **Verificar os custos de cada mês** contra a projeção.
5. **Dizer se está melhor ou pior que o previsto, sempre indicando o %.**
6. **2029 é o foco.** Toda conta termina nessa pergunta.

## 2. Por que 2029 é o foco

- 2029 é o ano em que a família passa a viver do que tem.
- Pelo retrato de 16/10/2026, **2029 ainda não fecha**: falta um valor por mês, e a falta cresce se os
  juros caírem e a inflação subir. O número está no Caixa da Família.
- Guardar mais até dez/2028 **não resolve sozinho**. O que resolve é mudar o que entra e o que sai por mês.
- Renda nova a partir de 2029 é a alavanca mais forte: cada real por mês vale mais que juntar.
- Por isso um gasto a mais hoje não é só um gasto: é menos chance de 2029 fechar.
- Onde está a conta inteira: `CAMINHOS-2029-16-10.md`, na pasta do Caixa da Família.

## 3. Os dois sistemas (não confundir)

**Caixa da Família** — é onde o número mora.
- Fica na máquina do Romero. Tem o plano mês a mês, o caixa, as dívidas, os imóveis e 2029.
- **Só o Romero e a conversa "Aba 00" mudam número ali.** Mais ninguém.

**Central da Família** — é o app da família: este repositório e o site no ar.
- Hoje ela **não tem nenhum número real da família**. O banco está vazio.
- Então o que o Galdino manda agora entra como **registro**, não como número de painel.

O fechamento de novembro que ele enviou em 07/12 está guardado em
`FECHAMENTO-NOVEMBRO-GALDINO-07-12.md`, na pasta de documentação do Caixa da Família.

## 4. Quanto tem que ter na conta (o colchão)

- Hoje o plano trabalha com um **colchão de valor fixo**, escolhido lá atrás.
- Há uma proposta **parada, esperando o Romero** (pedido P-059): trocar o colchão fixo por uma **reserva
  de emergência de N meses das contas fixas**, sem contar aluguel nem rendimento, em duas camadas:
  - só o que protege o patrimônio (financiamentos, condomínio, IPTU, carros, impostos, parcelamentos);
  - ou todas as contas fixas.
- Falta o Romero escolher **3, 6 ou 12 meses** e qual das duas camadas. Os três valores estão calculados
  no Caixa da Família.
- **Trabalho do Galdino:** medir o colchão de verdade todo mês, dizer se furou, por quanto, e em que mês
  fura se nada mudar.

## 5. O checklist do mês com a Andreza

- Saldo **banco por banco**, com a data da conferência.
- O que entrou e o que **não** entrou, com a data prometida de cada pendência.
- O que saiu **fora do planejado**, item por item.
- Cartões: fatura fechada, o que é parcela e até quando vai.
- Guardado: onde está, a que taxa, quanto rendeu no mês.
- Contas novas que apareceram (nota, adega, rescisão, reforma).
- Imóveis: aluguel que chegou, aluguel que atrasou, condomínio e IPTU pagos.

## 6. O relatório do mês (o jeito que o Romero quer ler)

- **Previsto × realizado**, linha por linha.
- **Sempre o %**: "entrou 8% menos que o previsto", "gastamos 12% acima".
- Um sinal claro no topo: **melhor, igual ou pior** que a projeção.
- **O efeito em 2029** de tudo que mudou no mês.
- O que ficou **faltando de informação**, com o nome de quem tem o dado.
- Todo número com data e origem. Nada de número solto.

## 7. Onde o Galdino trabalha, passo a passo

**Entrar no projeto**
- Endereço: `github.com/romeropernambuco/central-da-familia`
- Conta dele: `viniciusgpereira10`, com permissão de escrita (convite aceito em 07/12/2026).

**Ver o app no ar**
- `central-da-familia-eosin.vercel.app`

**Salvar um documento no projeto (sem programar)**
1. Abrir a pasta `docs` no GitHub.
2. `Add file` → `Create new file`. Para mudar um que já existe, abrir o arquivo e clicar no lápis.
3. Escrever o texto.
4. Embaixo, em `Commit changes`, escolher **"Create a new branch"**, com nome começando por `galdino/`
   (por exemplo `galdino/fechamento-dezembro`). Depois `Propose changes`.
5. **Nunca** escolher "commit directly to main", e nunca o ramo `fase-final`.
6. **Nunca escrever valor em reais da família aqui**, enquanto o repositório for público.

**Mexer no código (combinado de 23/12/2026)**
1. Partir sempre do código que está no ar. Em 23/12/2026 ele está no ramo `claude/carteira-e-orcamento`.
2. Criar um ramo novo começando por `galdino/` e trabalhar à vontade nele: salvar e enviar ao GitHub sem pedir.
3. Rodar `npm run verificar` e olhar a tela em 1280 e em 375 de largura.
4. Avisar o Romero quando estiver pronto, com o nome do ramo.

**Salvar números**
- Hoje **não existe lugar no app** para ele lançar nem conferir número. Isso ainda vai ser construído.
- Até existir: planilha ou mensagem direta ao Romero. No GitHub, só texto sem valor.
- A proposta dele de 08/12 (uma fonte só para cada número) está em `SUGESTOES-DO-GALDINO.md`, nesta
  mesma pasta, esperando o Romero decidir quem manda no número.

## 8. Colocar no ar: até onde ele vai

- O site oficial da família é a pasta `app/` do ramo `fase-final`, publicada pela Vercel.
- **Isso só vai ao ar com o "pode" do Romero, a cada vez.** É regra escrita dele, sem exceção.
- Publicar não é um botão: é montar o app a partir do código e mandar o deploy de produção. É trabalho de
  quem programa, com o "pode" do Romero na mão.
- Então o Galdino **prepara e avisa**. Não envia nada para `fase-final` e não publica.
- Como pedir: escrever ao Romero o que mudou, por quê, e esperar o "pode".

**O combinado para ninguém apagar o trabalho do outro (23/12/2026)**

Vale para todos que mexem no código, inclusive as conversas do Claude.

1. **O código vai para o GitHub antes de ir ao ar.** Nunca publicar só o app montado.
2. **Antes de publicar, juntar com o que está no ar.** Conferir se alguém publicou depois que você começou.
3. **Um publica por vez**, com o "pode" do Romero para aquela versão.
4. **Enviar para `fase-final` já é publicar.** O site troca sozinho. Nunca enviar à força.
5. **Depois de publicar, avisar** o que entrou e em que ramo está o código, e atualizar o ramo na parte 7.

A aba Viagens ainda não está no ar. O código dela está em `galdino/projecao-do-caixa`. Não juntar o ramo do ar por
cima desse, porque a aba some: levar só as mudanças que faltam.

## 9. O que ele não faz (regras do Romero)

- Não publica a versão que a família usa.
- Não roda nada no banco real.
- Não remove, resume, esconde nem encurta o que a família já vê e faz hoje.
- Dado real não sai do projeto. Print com dinheiro só no modo de exemplo.
- Nenhuma senha, chave ou segredo dentro do repositório.
- Quem ajuda na casa nunca vê dinheiro.

## 10. O que ainda falta construir

- Um lugar no app para ele lançar e conferir número. Hoje não existe.
- Decidir **quem manda no número**: o Caixa da Família ou a Central.
- Conferir de que Supabase ele falou: o Caixa da Família que está na máquina do Romero é um arquivo HTML
  montado por um programa em Python, **não é um banco**.
- Fechar o repositório (deixar privado). Está na fila, item 1 de "Agora".

## 11. O que está esperando ele (de 07 e 08/12/2026)

- O **saldo banco por banco**.
- A **data** da parte que não entrou em novembro.
- O **valor das rescisões** de fevereiro.
- A **data da venda da casa do Fernando**. Decisão do Romero em 09/12: **morar, ajustar e vender**, nesta
  ordem. A família mora nela agora, arruma a casa e vende depois. Enquanto morar, seguem o condomínio e o
  IPTU no caixa; o custo do ajuste ainda não tem valor nem prazo, e precisa entrar na conta.

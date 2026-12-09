# Sugestões do Galdino para a Central da Família

Bloco de notas. Não é fila de trabalho: nada daqui anda sem o "pode" do dono.
Quando um item for aprovado, ele entra em `docs/FILA.md` e sai daqui.

**De onde veio:** e-mail do Vinícius Galdino, 07/12/2026, 17h26, assunto
"Re: Conferência dos valores e caixa da família". Ele abriu e testou o app pelo link público;
no dia em que escreveu, a conferência do convite de colaborador do GitHub ainda o mostrava pendente.
Em 08/12 ele avisou que aceitou o convite em 07/12 às 14:45, com permissão de escrita. Até 09/12 ele não
tinha feito nenhum envio ao projeto.

## O que ele achou do app

Disse que é um bom projeto: o layout é bem organizado, o visual é bonito e o app é dinâmico.
Destacou o Escritório — os funcionários respondem ao toque, perguntam o que está pendente
e mostram o dia passando.

## 1. Colocar no ar para a família

**O que ele pediu:** publicar o app para a família usar de verdade.

- Hoje o que está no ar é a pasta `app/` do ramo `fase-final`.
- Antes de abrir para a família, a fila já tem dois itens que pesam: tornar o repositório privado
  (item 1 de "Agora" em `docs/FILA.md`) e a verificação ficar verde no GitHub.
- O banco ainda não tem dados da família. Publicar sem dado é mostrar o app vazio ou o exemplo.
- **Depende do dono:** item 1 de "Nunca sem o meu pode" — publicar no `fase-final`.

## 2. A Central ler os dados do Caixa da Família

**O que ele pediu:** a Central ler o Caixa da Família, para não existirem dois caixas com os
mesmos números.

- O Caixa da Família é o painel do financeiro (`Downloads\financeiro\Caixa da Família v16.html`),
  um arquivo que abre no navegador, sem internet, montado por um programa em Python.
- A Central guarda os dados dela no banco (Supabase).
- São dois mundos diferentes: um é arquivo na máquina, o outro é banco na internet. Não existe
  hoje nenhuma ponte entre eles.
- Caminhos possíveis, do mais simples ao mais pesado:
  1. O Caixa exporta um arquivo (texto ou planilha) e a Central importa, como o Anotar já faz com
     o extrato do banco. Simples, mas é manual todo mês.
  2. O Caixa grava direto no banco da Central. Dá mais trabalho e mexe no banco.
  3. A Central passa a ser a dona do número e o Caixa lê dela. É a inversão completa do que existe.
- **Perguntas que ficam para o dono:** quem manda no número, o Caixa ou a Central? E quem pode ver
  esse número no app, já que a regra da casa é que quem ajuda nunca vê dinheiro?
**A proposta que ele detalhou em 08/12:** uma fonte só para cada número.

- O plano e o caixa (previsto, pago, saldos) ficam no Caixa da Família, que continua dono do número.
- A Central **lê** direto de lá, sem copiar.
- O que for lançado na Central (gastos, extratos) é gravado no mesmo lugar, para os dois verem igual
  e o Caixa enxergar o que foi gasto fora do planejado.
- Argumento dele: assim não existem dois bancos para sincronizar, e nenhum sobrescreve o outro.
- Se o dono preferir a Central como dona do número, ele diz que o caminho é o mesmo, invertido.
- Ele fala em fazer isso "pelo Supabase do financeiro". **A conferir:** o Caixa da Família que está na
  máquina é um arquivo HTML montado por um programa em Python, não um banco. Falta saber que Supabase
  é esse, quem criou e o que já tem dentro.

- **Depende do dono:** mexe no banco e em privacidade.

## 3. Botão para puxar o extrato do mês

**O que ele pediu:** um botão para a família (ele citou o Romero, a Andreza e quem usar o app)
puxar o extrato do mês e ver o que foi gasto. Esse extrato iria todo mês para o financeiro geral.

- A tela de Lançamentos já mostra o histórico do mês. O que falta é a saída: um arquivo para
  guardar ou mandar.
- É o item mais simples dos três e o que não mexe em número nenhum.
- **Cuidado de privacidade:** o extrato tira dado da família do app. Precisa decidir quem pode
  gerar, o que entra (valor, etiqueta, quem gastou) e se o olho fechado também esconde no arquivo.
- **Depende do dono:** sai dado da família do projeto.

## Observação do que foi combinado

O retorno dele veio por e-mail. Este tipo de conferência de números deveria acontecer dentro da
Central da Família, não no e-mail. Enquanto não houver lugar no app para ele registrar e conferir
os números, tudo continua indo e voltando por fora.

Em 08/12 ele concordou com isso, por escrito, e propôs o caminho que está no item 2.

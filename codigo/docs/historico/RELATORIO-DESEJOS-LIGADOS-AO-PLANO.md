# Entrega: Desejos ligados ao plano (24/12/2026)

1. **Pedido:** o que a família decide na fila muda 2029 na hora, e todo "ok" mostra antes quanto falta por mês em 2029, sem e com o desejo. Sem publicar.

2. **Referência usada como "antes":** ramo `claude/base-unica`, versão a53e2aa, de 24/12/2026.

3. **O que mudou**
   - Cada pessoa edita o próprio desejo (nome, valor, mês e volta do dinheiro).
   - A fila tem o botão "Usar MM/AAAA no plano", com 2029 antes e depois à vista. É um toque, e o Desfazer volta.
   - Guardar, combinar, marcar feito, desistir e tirar da lista mostram 2029 antes e depois e só então gravam. "Feito" pergunta se a compra já foi anotada.
   - A fila mostra quanto todos os desejos juntos tiram de 2029, a partir do mesmo número do Planejamento.
   - Dois avisos novos: viagem que parece estar 2 vezes na conta e desejo marcado para 2029 ou depois.

4. **Arquivos alterados** (linhas a mais / a menos)
   - `lib/efeitoDoDesejo.ts` (44) e `lib/contaDosDesejos.ts` (59), novos: a conta do antes e depois, com a lista inteira. O motor de 2029 não mudou.
   - `lib/edicaoDoDesejo.ts` (43), novo: manda só o que a pessoa mudou.
   - `lib/viagemRepetida.ts` (41), novo: quando 2 viagens parecem a mesma.
   - `api/desejosNoBanco.ts` (23), novo: o desejo no formato do banco.
   - `api/exemplo.ts` (20/16), `api/protegida.ts` (8/2), `api/real.ts` (5/15) e `api/tipos.ts` (6/1): editar, mudar o mês e desfazer.
   - `componentes/ConfirmarDesejo.tsx` (108), `UsarOMes.tsx` (52), `Efeito2029.tsx` (28) e `FonteDosDesejos.tsx` (26), novos: as peças da tela.
   - `componentes/DesejoDaLista.tsx` (124) e `frasesDoDesejo.ts` (219), novos: saíram de dentro de `Desejos.tsx`.
   - `componentes/FilaDesejos.tsx` (36/7): o botão do mês e o total.
   - `telas/desejos/Desejos.tsx` (279/369), `useConta2029.ts` (50, novo) e `desejos.css` (8/0): a tela.

5. **Inventário da aba Desejos:** 26 itens antes, os mesmos 26 depois, e 6 novos.
   - Formulário: "Quero…" com a frase de cada papel; "O que é caixa e piso?"; o que é; quanto custa; quando; a resposta com selo, frase e gráfico; os avisos de espera, demora, erro e olho fechado; quem paga; o dinheiro volta; adiantado, volta, mês e "É certo?"; o que falta preencher; Guardar na lista.
   - Viagens planejadas.
   - Lista: título e contagem; buscando, falha e tentar de novo; falha de quem paga; fila do casal com explicação, lugares, meses, efeito e setas; lista vazia; nome, dono, mês, volta, situação e valor; a resposta de cada um; a frase da pessoa e "Criar meta"; quem paga; situações e "Tirar da lista"; "Só X muda este desejo."; a nota do fim; o atalho que vem do Anotar.
   - Novos: editar; usar o mês; 2029 antes e depois; total da fila; aviso de viagem repetida; de onde vem o número de 2029.
   - Nada removido. "Quem paga?" não aparece no formulário só enquanto se edita: a escolha continua na lista.

6. **Verificação:** no fim deste arquivo.

7. **Testes novos:** 47, em 5 arquivos.
   - `telas/desejos/DesejoLigadoAoPlano.test.ts` (18): o desejo de R$ 12.000 vai para outubro com um toque, o número é o mesmo da Mesa e o Desfazer volta; nenhum "ok" grava antes do efeito; com o olho fechado nada vale; só o dono muda; com a Caixa ligada o número é o do Planejamento; a pessoa da família não vê 2029.
   - `lib/contaDosDesejos.test.ts` (7): um desejo do salário que tira outro de dentro do limite aparece em 2029, e a mesma conta não roda 2 vezes.
   - `lib/efeitoDoDesejo.test.ts` (8), `lib/viagemRepetida.test.ts` (5) e `api/desejosNoBanco.test.ts` (9).

8. **Vi funcionando,** só com dados inventados
   - Computador (1280) e celular (375), com valores visíveis e escondidos, sem nada passando da largura da tela.
   - Cliquei em guardar, usar o mês, Desfazer e Editar. Abri as perguntas de Combinado, Feito, Desisti e Tirar da lista, e voltei sem confirmar: a confirmação está nos testes.
   - Desejos mostrou "Sem os 3: faltam R$ 11.278,55 por mês", o mesmo número do Planejamento.
   - Como filha, não aparece 2029. Como ajudante da casa, a aba não abre.
   - Sem internet, com a tela já aberta, usar o mês funcionou no exemplo.
   - A versão testada não tem o endereço do banco real, e nenhum pedido saiu do computador.

9. **Só li no código:** a gravação no banco real. Os nomes das colunas e a permissão de mudar o próprio desejo foram conferidos nos arquivos do projeto.

10. **Não verifiquei**
    - O uso no banco real e o login de cada pessoa.
    - Abrir o app sem internet desde o começo.
    - 2 aparelhos de verdade mudando o mesmo desejo. Só simulei no teste.

11. **Achei e não mexi**
    - Com a Caixa ligada, o Planejamento não soma os desejos. Por isso, mudar o mês muda 2029 em Desejos, mas não lá. A tela Desejos avisa. O conserto é no Planejamento.
    - O "cabe?" de cada mês usa os números da Central, e "Em 2029" usa a previsão da Caixa. O app já tinha essas 2 fontes.
    - A meta que a filha criou de um desejo não acompanha quando ela edita o valor. A peça é da aba Meu orçamento.
    - 2 testes antigos esperam um tempo fixo e podem falhar com o computador muito ocupado: `ux-cobertura.test.ts` (0,4 segundo) e `QuemPagaDesejo.test.ts` (1 segundo).
    - A conferência automática do GitHub falha no teste do protótipo J, um encaixe do desenho. Já falhava na base única, antes desta mudança. No computador ele passa.

12. **Dependências, configurações ou testes alterados:** 1 teste antigo mudou, com o "Pode mudar" do dono (ver "Depois da entrega"). Nenhuma biblioteca foi instalada e a estrutura do banco não muda.

13. **Revisão independente:** um ajudante leu só o código, 2 vezes.
    - Na primeira, apontou 11 pontos. Corrigi 10. O mais grave: com a Caixa ligada, Desejos dizia que faltavam R$ 14.523,04 e o Planejamento, R$ 11.278,55. O que ficou é o da meta da filha, no item 11.
    - Na segunda, conferiu as correções e apontou mais 6 pontos, nenhum grave. Corrigi os 6: a tela explica que o gráfico usa outra fonte, avisa quando o número pode ser antigo ou ainda mudar, diz quando falta a conta, não trava o botão se a lista não abrir, não apaga o que a pessoa escreveu e mostra a fonte já no primeiro desejo.
    - Esses últimos consertos não passaram por uma terceira leitura. 2 deles têm teste novo.

14. **Decisões que são suas**
    - Juntar à base única, sem publicar.
    - Publicar. Esta aba usa a previsão da Caixa, que só existe na base única. Por isso ela não vai ao ar sozinha: vai junto com Início, Casa, Carteira, Gastos e Planejamento, que também esperam o seu "pode".

## Erros no caminho, causa e conserto

- **2029 diferente do Planejamento.** Causa: a aba não usava a previsão da Caixa. Agora parte do mesmo número.
- **"Não muda 2029" quando mudava.** Causa: a conta olhava um desejo só, e o limite do salário é dividido entre todos. Agora olha a lista inteira.
- **"•••" que ficava depois de abrir o olho.** Causa: a frase era guardada com o olho fechado. Já era assim antes.
- **Editar com o desejo mudado em outro aparelho.** Causa: a edição regravava tudo. Agora manda só o que mudou, e avisa se o desejo saiu da lista.
- **A tela refazia a mesma conta de 2029 várias vezes.** Causa: numa limpeza, tirei a memória da conta. Voltou, e abrir a tela custa o mesmo que antes: cerca de 0,4 segundo de processador.
- **Tirar da lista algo já feito parecia melhorar 2029.** Agora diz "não muda nada".
- **2 testes do projeto reclamaram.** Causa: a peça da lista estava na pasta das telas e montava o nome do dono. Ela foi para `componentes/`, e o nome voltou para a tela.

## Saída da verificação (item 6)

Mesmos passos do `npm run verificar`, rodados em partes: `tsc --noEmit`, `eslint src --max-warnings 194`, `prettier --check` e `vitest run`.

```
tipos: saida 0
194 problems (0 errors, 194 warnings)   (limite: 194)
All matched files use Prettier code style!
parte 1   Test Files  2 failed | 48 passed (50)   Tests  2 failed | 750 passed (752)
parte 2   Test Files  50 passed (50)              Tests  672 passed (672)
parte 3   Test Files  50 passed (50)              Tests  813 passed | 3 todo (816)
parte 4   Test Files  47 passed (47)              Tests  402 passed (402)
```

As 2 falhas da parte 1 foram dos protótipos J e M, que abrem um navegador: passaram dos 30 segundos permitidos, com o computador cheio de outras tarefas. Eles não usam a aba Desejos. Repetidos sozinhos, sem mudar nada:

```
src/propostas/j/proposta.test.ts (10 tests) 11740ms   Tests  10 passed (10)
src/propostas/m/proposta.test.ts (12 tests) 11481ms   Tests  12 passed (12)
```

Depois dessa rodada tirei de `lib/efeitoDoDesejo.ts` uma função que só o teste usava. Repeti os tipos, a formatação e os 15 testes ligados a ela: tudo passou.

Conferência do GitHub na versão e05b8b8 (o código final): tipos, padrão e formatação passaram. Nos testes, a única falha foi a do protótipo J, igual à da base a53e2aa.

## Depois da entrega: trocar quem paga também mostra 2029 (24/12/2026)

- **Pedido:** na lista, trocar "Da família" por "Do meu salário" gravava com um toque, sem mostrar 2029. O dono respondeu "Pode mudar".
- **O que mudou:** a troca abre o mesmo quadro dos outros botões, com 2029 antes e depois, e uma frase que diz o que acontece com a fila e com o limite do mês. Só grava no "Confirmar". Com o olho fechado, pede para abrir o olho.
- **Arquivos:** `componentes/ConfirmarDesejo.tsx`, `telas/desejos/Desejos.tsx` e `lib/contaDosDesejos.ts`. A conta é a mesma.
- **Teste antigo ajustado:** só o primeiro de `componentes/QuemPagaDesejo.test.ts`. Ele continua conferindo tudo o que conferia, e agora também que nada muda antes do "Confirmar". Os outros 4 não mudaram.
- **Testes novos:** 3, em `telas/desejos/DesejoLigadoAoPlano.test.ts` (agora 21): só grava depois do ok, nas 2 direções; acima do limite diz que 2029 não muda e por quê; olho fechado trava.
- **Vi funcionando:** computador (1280) e celular (375), olho aberto e fechado, só com dados inventados. Um fone de R$ 250 leva a falta de R$ 11.442,04 para R$ 11.441,08 por mês.
- **Desfazer:** testado na tela de exemplo, na primeira troca e na volta. Devolve a escolha anterior e a fila.
- **Não verifiquei:** o banco real. Também não houve revisão de um ajudante nesta parte. A mudança é pequena e usa o quadro que já foi revisado.

### Verificação desta parte (no computador)

```
tipos: saída 0
padrão: 194 problems (0 errors, 194 warnings), limite 194
formatação: All matched files use Prettier code style!
testes, parte 1: 3 failed | 752 passed (755)
testes, parte 2: 663 passed | 9 skipped (672), com 1 arquivo parado no preparo
testes, parte 3: 1 failed | 812 passed | 3 todo (816)
testes, parte 4: 402 passed (402)
```

- As falhas foram todas por tempo esgotado, com o processador a 100%: `propostas/isolamento`, `propostas/j`, `propostas/l`, `propostas/m` e `fase_final_real`. Repetidos com menos coisa junto, os 5 passaram inteiros (1/1, 10/10, 10/10, 12/12 e 9/9).
- `QuemPagaDesejo.test.ts` ainda falha às vezes com o computador cheio, na linha 63. É uma linha antiga, que dá 1 segundo para a tela abrir, antes de qualquer troca. Não mudei esse tempo.

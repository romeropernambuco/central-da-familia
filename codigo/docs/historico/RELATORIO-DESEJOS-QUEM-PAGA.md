# Entrega: quem paga o desejo (23/12/2026)

1. **Pedido:** escolher, ao cadastrar um desejo, se ele é "da família" ou "do meu salário", sem publicar.

2. **Referência usada como "antes":** ramo `claude/mesa-e-fila`, versão 086b555, de 23/12/2026.

3. **O que mudou**
   - O casal vê "Quem paga?" no formulário e nos próprios desejos da lista.
   - "Do meu salário" sai da fila do casal. Se couber no limite do mês, também sai da conta de 2029, porque o limite já é descontado.
   - Se passar do limite, continua em 2029. A conta completa segue à vista, e a fila avisa que já desconta esse valor.
   - Criar, mudar ou tirar um desejo agora atualiza a conta de 2029.
   - Correção à parte: a resposta "Dá para comprar" da filha volta a ficar verde.

4. **Arquivos alterados**
   - `lib/desejosDoSalario.ts` (novo): a regra.
   - `componentes/QuemPagaDesejo.tsx` (novo): os botões e a resposta na lista.
   - `telas/desejos/Desejos.tsx` e `desejos.css`: a escolha na tela e a cor.
   - `componentes/FilaDesejos.tsx`: o aviso do desejo que passa do limite.
   - `api/real.ts`, `api/exemplo.ts`, `api/tipos.ts`: guardar a escolha e aplicar a regra em 2029.
   - `api/recursos.ts`: a conta de 2029 relê depois de mexer num desejo.
   - Linhas a mais e a menos: estão no próprio commit.

5. **Inventário da tela Desejos**
   - Antes, 10 itens: formulário (nome, valor, mês), "O dinheiro volta?", resposta com gráfico, guardar, viagens planejadas, fila do casal, lista, situações do desejo, tirar da lista, nota do fim.
   - Depois, 11: os mesmos 10 e "Quem paga?".
   - Nada removido. "O dinheiro volta?" fica escondido só enquanto "Do meu salário" está marcado, porque ali não há volta para a família.

6. **Verificação:** no fim deste arquivo.

7. **Testes novos**
   - `lib/desejosDoSalario.test.ts`: cabe no limite exato, não passa 1 centavo, soma por pessoa e por mês, e não sai da conta sem saber o limite.
   - `componentes/QuemPagaDesejo.test.ts`: marcar e desmarcar muda a fila e 2029; acima do limite continua em 2029; tela e conta usam o mesmo limite; a filha não vê a escolha.

8. **Vi funcionando,** só com dados inventados
   - Computador (1280) e celular (375), com valores visíveis e escondidos.
   - Tênis de R$ 600, moto de R$ 20.000, trocar a escolha e desfazer.
   - A versão testada não contém o endereço do banco real.

9. **Só li no código:** a gravação no banco real. A permissão local deixa quem cria ler o próprio desejo.

10. **Não verifiquei**
    - O uso no banco real e o login de cada pessoa.
    - A tela sem internet.
    - 2 pessoas mudando a escolha ao mesmo tempo.

11. **Achei e não mexi**
    - Se só a leitura da escolha falhar, 2029 conta todos os desejos, mas a tela pode dizer que um deles não desconta. É raro e se acerta na próxima leitura.
    - "Desfazer" logo depois de guardar desfaz só a escolha: o desejo fica na lista como da família.
    - Com o computador muito ocupado, abrir o app passou dos 15 segundos permitidos e mostrou o aviso de falha. Já era assim.

12. **Dependências, configurações ou testes alterados:** nenhum teste antigo mudou e nenhuma biblioteca foi instalada. Há uma chave nova de configuração, `desejos_quem_paga`; a estrutura do banco não muda.

13. **Revisão independente:** um ajudante leu só o código e apontou 4 pontos. Corrigi 3: a fila que não avisava, a conta que sumia acima do limite e 2029 desatualizado. O quarto é o primeiro do item 11.

14. **Decisões que são suas:** publicar ou não.

## Saída da verificação (item 6)

Mesmos passos do `npm run verificar`, rodados em partes: `tsc --noEmit`, `eslint src --max-warnings 194`, `prettier --check` e `vitest run`.

```
tipos 0
194 problems (0 errors, 194 warnings)   (limite: 194)
All matched files use Prettier code style!
Test Files  54 passed (54)    Tests  865 passed (865)
Test Files  54 passed (54)    Tests  782 passed | 3 todo (785)
Test Files  52 passed (52)    Tests  471 passed (471)
Test Files  7 passed (7)      Tests  63 passed (63)
```

A correção da cor entrou depois dessa rodada, em commit próprio, com os testes ligados a ela repetidos.

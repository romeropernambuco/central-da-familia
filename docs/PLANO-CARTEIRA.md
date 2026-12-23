# Plano: o mapa do dinheiro na Carteira

23/12/2026. Todos os valores deste documento são inventados. As escolhas do dono estão em `docs/DECISOES-DO-DONO.md`.

## O que a família ganha

Abrir a Carteira e saber duas coisas em 5 segundos:

1. A reserva aguenta quantos meses?
2. O dinheiro da conta já tem dono?

## O que aparece na tela

No começo da Carteira, acima dos botões Cartões e Investimentos. Nada do que existe hoje sai ou muda.

**Cartão 1: A reserva**

- À vista: "A reserva aguenta 4,5 de 6 meses. Faltam R$ 15.000."
- Uma barra com 6 partes, uma por mês.
- Fechado, em "Como foi calculado": quanto está livre para sacar, quanto está travado e quando solta.
- Botão "Ajustar": quantos meses e quanto custa um mês protegido.

**Cartão 2: O dinheiro da conta já tem dono?**

- À vista: "Quase tudo já tem. R$ 3.000 estão livres."
- Uma barra com as partes: faturas, contas com data, dia a dia, viagens e livre.
- Tocar em uma parte mostra de onde ela veio e se é fato ou estimativa.
- "E se eu gastar à vista agora?": mostra de onde o dinheiro sairia e quanto 2029 perde por mês.

Com o olho fechado, os dois cartões escondem valores, barras e meses. Só o casal abre a Carteira, como hoje.

## Duas reservas, que não podem se misturar

O app já tem uma "reserva combinada". Ela é descontada do limite da Casa antes de calcular quanto dá para gastar hoje.
Se os 6 meses fossem colocados ali, o "pode gastar hoje" da Casa iria a zero e o aviso de reserva baixa apareceria todo
mês. O limite pessoal de cada um não mudaria.

Por isso:

- **Reserva do mês:** a que já existe. Continua igual, no mesmo lugar e com a mesma conta.
- **Reserva de emergência:** a nova, de 6 meses. Fica guardada separada e não mexe no gasto do dia.

## De onde vem cada número

- **Meta da reserva:** 6 vezes o custo de um mês protegido. O casal informa esse custo.
- **O que já cobre a reserva:** as aplicações que podem ser sacadas hoje. Aplicação travada até o vencimento aparece ao
  lado, mas não conta.
- **Faturas:** as que vencem em até 30 dias e não foram pagas. É a conta que o Início já usa.
- **Contas com data:** as contas do ano que vencem em até 30 dias.
- **Dia a dia:** o que ainda resta dos limites do mês. É estimativa.
- **Viagens:** o que já deveria estar no cofrinho de cada viagem até este mês.
- **Efeito em 2029:** o motor que já calcula o plano. É estimativa.

O dinheiro da conta não soma na reserva, para o mesmo real não aparecer nos dois cartões.
Número que falta aparece como "falta informar", nunca como zero.

## O saldo da conta na versão da família

O cartão da reserva funciona na versão da família sem mudar o banco.

O cartão da conta precisa do saldo de cada conta. Hoje isso só existe no modo de exemplo. O arquivo que cria esse lugar no
banco está pronto desde novembro (`f_11`), mas o último registro do projeto diz que ele não foi aplicado.

Até lá, na versão da família, o cartão da conta mostra as partes e diz "falta informar o saldo da conta".

## Arquivos

Nas etapas 1 a 3, nenhuma mudança no banco, no login ou em bibliotecas.

- Novo: `codigo/src/lib/mapaCarteira.ts` e o teste dele, com as contas.
- Trazido do ramo do Início (`1368fac`): `codigo/src/lib/liberacao.ts` e o teste dele, que já separam livre e travado.
- Novo: `codigo/src/telas/carteira/MapaCarteira.tsx`, o estilo e o teste dele.
- Alterado: `codigo/src/telas/carteira/Carteira.tsx`, só para encaixar o mapa.
- Alterado: `codigo/src/api/tipos.ts`, só para aceitar a escolha nova, `reserva_emergencia`.

## Etapas

1. **As contas e os testes delas.** Nada aparece na tela.
2. **O cartão da reserva**, com o botão "Ajustar".
3. **O cartão da conta**, com a compra simulada, a verificação completa e os prints em celular e computador.
4. **O saldo real das contas.** Mexe no banco e tem um "pode" só dela.

## Como saber que deu certo

- Mudar a reserva de emergência não muda o "pode gastar hoje" em nenhum centavo.
- A soma das partes é sempre igual ao saldo da conta. Se as partes passam do saldo, a frase diz quanto falta.
- Aplicação sem data de vencimento e travada não conta como livre.
- Fatura paga não aparece.
- Quem ajuda na casa não vê nada disso.

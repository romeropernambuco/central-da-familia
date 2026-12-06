# Mapa da Central da Família

5 folhas A4 deitadas: como funciona, quem abre cada aba, a fila de trabalho no tempo e 14 processos etapa por etapa (7 de quem usa, 7 do time).

- `mapa-central.pdf`: para imprimir ou projetar.
- `mapa-central.html`: a mesma coisa para abrir no navegador.
- `dados-mapa.json`: todos os fatos do mapa, num arquivo só.

## Como atualizar

1. `node docs/mapa/montar-dados.js` lê o código do ramo de trabalho e refaz o `dados-mapa.json`.
2. `node docs/mapa/gerar.js` redesenha o `mapa-central.html`.
3. Conferir com o `scripts/conferir.js` da skill `mapa-de-projeto` e olhar os prints.

O mapa só mostra como o sistema funciona. Nenhum valor, saldo ou nome de pessoa da família entra aqui.

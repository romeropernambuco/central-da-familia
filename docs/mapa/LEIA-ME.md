# Mapa da Central da Família

15 folhas A4 deitadas: capa em mapa mental, como funciona, quem abre cada aba, 4 folhas de processos de quem usa, o relógio das rotinas, a fila e o primeiro dia de quem programa, os processos do time e, em anexo, 5 folhas dos painéis antigos. São 29 processos, com quem faz cada etapa e o que acontece se der errado.

- `mapa-central.pdf`: para imprimir ou projetar.
- `mapa-central.html`: a mesma coisa para abrir no navegador.
- `dados-mapa.json`: todos os fatos do mapa, num arquivo só.
- `fatos-escritos.js`: os processos e as rotinas, escritos a partir dos documentos e do código. Processo novo entra aqui.

## Como atualizar

1. `node docs/mapa/montar-dados.js` lê o código do ramo de trabalho e refaz o `dados-mapa.json`.
2. `node docs/mapa/gerar.js` redesenha o `mapa-central.html`.
3. Conferir com o `scripts/conferir.js` da skill `mapa-de-projeto` e olhar os prints.

O mapa só mostra como o sistema funciona. Nenhum valor, saldo ou nome de pessoa da família entra aqui.

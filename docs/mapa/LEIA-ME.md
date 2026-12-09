# Mapa da Central da Família

9 folhas A4 deitadas: capa em mapa mental, como funciona, quem abre cada aba, a fila de trabalho no tempo, o relógio das rotinas e 28 processos etapa por etapa, com quem faz cada etapa.

- `mapa-central.pdf`: para imprimir ou projetar.
- `mapa-central.html`: a mesma coisa para abrir no navegador.
- `dados-mapa.json`: todos os fatos do mapa, num arquivo só.
- `fatos-escritos.js`: os processos e as rotinas, escritos a partir dos documentos e do código. Processo novo entra aqui.

## Como atualizar

1. `node docs/mapa/montar-dados.js` lê o código do ramo de trabalho e refaz o `dados-mapa.json`.
2. `node docs/mapa/gerar.js` redesenha o `mapa-central.html`.
3. Conferir com o `scripts/conferir.js` da skill `mapa-de-projeto` e olhar os prints.

O mapa só mostra como o sistema funciona. Nenhum valor, saldo ou nome de pessoa da família entra aqui.

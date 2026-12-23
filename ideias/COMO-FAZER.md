# Como fazer um protótipo de aba

Um arquivo por aba: `ideias/<aba>.html`. Abre direto do disco, sem internet e sem biblioteca.

## Antes de desenhar

1. Leia `docs/REGRAS-DE-CRIATIVIDADE.md` inteiro e as "Regras fixas" de `codigo/src/propostas/BRIEFING.md`.
2. Leia a tela da aba em `codigo/src/telas/` e as contas dela em `codigo/src/lib/`. Procure se a ideia já existe.
3. Tenha 3 ideias, dê a nota de cada uma e prototipe só a melhor.

## No arquivo

- No começo: `<link rel="stylesheet" href="estilo.css">` e `<script src="motor.js"></script>`.
- Use as classes de `estilo.css`. CSS próprio só para o que faltar, com as mesmas cores.
- **Todo efeito em 2029 sai de `motor.js`**, nunca de conta própria: `Central.rumo()`, `Central.efeito2029(e => ...)`,
  `Central.efeitoDeUmaVez(centavos, 'AAAA-MM')`, `Central.efeitoPorMes(centavos)`. Valores em centavos.
  O código está em `ideias/exemplo.entrada.ts`.
- Família inventada: Ana e Bruno (casal), Lia (filha), Duda (Assessora da Casa). Nenhum valor ou nome real.
- Selo "Exemplo: dados inventados" à vista.
- Botão "Esconder valores": fechado, some todo valor, porcentagem calculada e gráfico.
- Um gráfico só, com uma pergunta no título e a resposta escrita em uma frase logo abaixo.
- Três perguntas prontas, com resposta calculada na hora, dizendo o que é fato, o que é estimativa e de onde veio.
- Verde é certo, amarelo é extra ou provável, vermelho é o que sai.
- Dado que falta aparece como "falta informar", nunca como zero.
- Quem ajuda na casa nunca vê dinheiro.
- A pessoa entende em 5 segundos. O principal cabe na primeira tela.
- Funciona em 375 e em 1280 de largura, sem rolagem para o lado. Botão com 44 de altura ou mais.
- Português simples e frases curtas. Nada de "seção de pendências" na tela.

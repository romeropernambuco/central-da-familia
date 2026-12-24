# Rascunhos de SQL para você revisar

**Nada aqui foi aplicado em nenhum banco, nem testado contra um banco de verdade.** Eu li o SQL atual
(migrações `rev_02`, `rev_04`, `f_02`, `f_04`) e gerei estes arquivos por script, partindo do texto original,
para não haver erro de transcrição. Antes de rodar no projeto de verdade, rode num projeto de teste ou
revise linha por linha.

Esta pasta **não** é a pasta `migracoes/`. Os arquivos não entram em nenhum fluxo automático.

## Ordem

1. Aplique a série `f_01` a `f_15` (roteiro em `roteiro-migracoes-supabase.md`).
2. **B_pagador_no_mesmo_gasto.sql** (depende da `f_04`). Depois rode a consulta de teste do bloco 8 e `produto.teste_tranca_f()`.
3. Publique o app novo.
4. **A_fechar_entrada_antiga_da_equipe.sql**, só depois do app novo estar no ar.

## O que cada arquivo faz

### A · Fechar a entrada antiga da equipe

A função antiga `produto.entrar_equipe(codigo)` aceita só os 4 números, sem o link do convite. O app
novo já usa `entrar_equipe_convite`, então a antiga pode morrer.

- Faz o mesmo que o **bloco 6** do `RODAR_NO_SUPABASE.sql`. **Não rode o bloco 6 junto: rode só este.**
- **Mais uma coisa que o bloco 6 não faz:** existe um teste no banco que exige que a entrada antiga
  continue funcionando (`CONTROLE entrada antiga (so os 4 numeros) continua`, dentro de
  `produto._teste_revisao()`). Sem ajustá-lo, `produto.teste_vazamento()` passaria a devolver **1 linha
  falhando** e pareceria que vazou algo. O arquivo troca esse teste para exigir o contrário.
- O ajuste do teste é feito no **texto vivo** da função (a `f_02` faz igual), então não apaga o
  ajuste que a `f_02` já faz nela.
- Os outros testes que chamam `entrar_equipe` esperam que ela **recuse**, então continuam passando.
- Desfazer: `A_desfazer.sql`.

### B · Gravar quem pagou na mesma transação do gasto

Hoje o app grava o gasto e depois faz um segundo passo para gravar o pagador. Se o segundo falha, o
gasto fica sem pagador. Este arquivo acrescenta um argumento opcional `pago_por` em
`produto.lancar_com_chave`, e o gasto e o pagador entram juntos ou nenhum entra.

- Quem chama com 9 argumentos continua funcionando. **O app atual funciona sem mudar nada.**
- Regras (confirme): `autor` continua sendo quem anotou, e o pagador **nunca** é preenchido sozinho. O
  pagador tem que ser membro ativo da mesma família, casal ou pessoa. O Assessor da Casa não informa
  pagador. A pessoa da família só consegue marcar a si mesma, porque só enxerga a própria linha em
  `membros`. Repetir a mesma chave não mexe no pagador.
- A diferença para o original da `f_04` é só a validação do pagador e o `pago_por` no `insert`.
- **Depois de aplicar**, uma mudança pequena no app passa a enviar `pago_por` junto. Peça ao Codex, é só
  app. Até lá, o app continua com o segundo passo.
- Desfazer: `B_desfazer.sql`.

## O que NÃO precisa de SQL (conferi)

- **"Ligar o login ao membro" (`membros.user_id`):** a coluna **já é legível**. O app lê `membros` com
  `select('*')` e já mapeia `user_id` quando ele chega. A política `membros_ver` deixa o casal ver todos
  e a pessoa ver a si mesma. O que falta é só o app usar isso em todo lugar. É trabalho do app.
- **Placar do casal no modo real:** o banco já entrega os envelopes, e a fórmula do "se continuar
  assim" (`projecao`) está no app. Dá para derivar o placar no app a partir dos envelopes, **desde que**
  o campo `pontual_mes` também venha do banco (não confirmei). É trabalho do app.
- **`lanc_mudar` com pagador:** não precisa de SQL novo, porque a coluna `pago_por` já tem permissão de
  `update` (`f_04`) e o app corrige por aí.

## O que continua dependendo de você e do banco

Saldo em conta real (aplicar a `f_11` e decidir a regra do cheque especial), dívidas, e os pedidos
listados em `codigo/DEFINICOES-PROVISORIAS.md` nas seções "Pedidos ao banco".

---

### C · Empresas e energia solar

Rascunho de 23/12/2026. **Não foi aplicado nem testado contra um banco. Espera o seu "pode".**

O que faz:

- Cria a ficha de cada fonte de renda que não é aplicação nem imóvel: empresa, energia solar ou outro
  (`produto.fontes_de_renda`). Guarda nome, de quem é, a parte em %, o combinado por mês, se é certa e
  desde quando, o dia em que cai, início e fim, onde está o documento e quem mais sabe cuidar.
- Cria o caderno do mês (`produto.fontes_de_renda_meses`): o previsto, o que chegou, o dia, ou "não veio"
  com o motivo. Uma linha por fonte e mês. Para energia solar, também os kWh e a economia na conta de luz.
- Campo vazio quer dizer "falta informar". Nenhum valor nasce como zero.
- "Onde está o documento" guarda só o lugar. Nunca o documento, número ou senha.
- Só o casal vê e grava. Quem ajuda na casa e a pessoa da família não veem nada. Negado por padrão.
- Gravar duas vezes não duplica.
- A cópia de segurança passa a levar as duas tabelas.
- Tem autoteste com um teste por papel (casal, pessoa, equipe e alguém de fora), desfeito no fim.
- **Não liga com a gaveta da usina da empresa (`public.usina_dados`).** A família informa à mão o que recebeu.

De que depende:

- Das travas que já existem: `produto.meu_papel`, `produto.familias_com_papel` e `produto.meu_membro` (`f_01`).
- De `produto.exportar_familia` com o trecho de `config` escrito como na migração
  `20261122081437_produto_rua_e_aluguel_em_tabelas.sql`. Se o trecho mudou, o arquivo para com erro e
  nada é gravado.

A ordem:

1. Depois da série `f_01` a `f_15` e da migração `20261122081437`.
2. Não depende do A nem do B. Pode vir antes ou depois deles.
3. Rode primeiro num banco de teste. O arquivo pode rodar duas vezes sem estragar.
4. Só depois publique a tela que usa as funções novas.

O que não consegui confirmar (está marcado dentro do arquivo):

- Se o autoteste consegue criar membro de mentira com papel "pessoa" e "equipe" no banco de hoje.
- Se quem roda o arquivo consegue fazer o teste da leitura direta como usuário comum.

Desfazer: `C_desfazer.sql`. **Ele apaga as fichas e os meses gravados, sem volta.** Baixe a cópia de
segurança antes.

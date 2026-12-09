// Fatos do mapa que são texto, não contagem: os processos (etapa por etapa) e as rotinas no tempo.
// Tudo aqui foi lido no repositório, no ramo de trabalho. Fontes: codigo/LEIA-ME.md, docs/FILA.md, CLAUDE.md,
// codigo/docs/ORIENTACOES-PARA-PROGRAMADORES.md, codigo/PRIVACIDADE.md, codigo/src/lib/escritorio/equipe.ts
// (o que cada funcionário faz e quando), os textos das telas em codigo/src/telas e o histórico de commits.
// Nenhum valor, saldo ou nome de pessoa da família entra aqui.
//
// Cada passo é [texto, tipo, quem].
//   tipo: '' etapa · 'trava' condição · 'pode' espera o dono · 'fim' onde o processo chega
//   quem: casal · familia · equipe · app · banco · esc (um funcionário do Escritório) · time · dono
// Entre 2 passos vai 1 verbo.

const uso1 = [
  { nome: 'Entrar pela 1ª vez', passos: [['Alguém do casal convida e escolhe: adulto ou filho', '', 'casal'], ['Código de 6 números chega no e-mail', '', 'app'], ['Primeiro uso: informa a renda e depois os limites', '', 'casal'], ['Início, com o resumo de hoje', 'fim', 'app']], verbos: ['manda', 'abre o', 'leva ao'] },
  { nome: 'Chamar quem ajuda na casa', passos: [['Toca em "Gerar código" na aba Casa', '', 'casal'], ['Mostra 1 link e 1 código de 4 números', '', 'app'], ['WhatsApp abre com a mensagem pronta: o app nunca envia sozinho', '', 'casal'], ['Abre o link e digita o código', 'trava', 'equipe'], ['Vê só a aba Casa, sem nenhum valor', 'fim', 'equipe']], verbos: ['gera', 'abre o', 'recebe', 'entra e'] },
  { nome: 'Anotar um gasto', passos: [['Abre o Anotar pela tela ou pelo atalho do ícone', '', 'familia'], ['Digita o gasto ou tira foto do cupom, que a IA lê', '', 'familia'], ['1 toque grava 1 vez só, mesmo tocando 2 vezes', 'trava', 'banco'], ['Sem internet, fica no celular e é reenviado depois', '', 'app'], ['Aparece em Gastos e entradas, com Desfazer', 'fim', 'app']], verbos: ['escolhe', 'salva', 'se cair', 'entra em'] },
  { nome: 'Colar o extrato do banco', passos: [['Copia o extrato no app do banco', '', 'casal'], ['Cola no Anotar: texto, CSV ou OFX', '', 'casal'], ['Sugere o limite de cada gasto', '', 'app'], ['Gasto repetido não é salvo de novo', 'trava', 'app'], ['Mês atualizado em Gastos e entradas', 'fim', 'app']], verbos: ['cola', 'lê e', 'confere', 'fecha em'] },
  { nome: 'O limite do mês', passos: [['Define o limite de cada pessoa', '', 'casal'], ['Vale do mês atual em diante: mês fechado não muda', 'trava', 'banco'], ['Assistente do Orçamento acompanha limite e gastos', '', 'esc'], ['Meu orçamento mostra limite, sobra e metas', '', 'app'], ['Dia 01: o Contador fecha o mês e diz quanto sobrou', 'fim', 'esc']], verbos: ['grava', 'passa ao', 'mostra em', 'até o'] },
  { nome: 'Fechar o olho', passos: [['Toca no olho, em qualquer tela', '', 'familia'], ['Some número, nome, gráfico e barra', '', 'app'], ['Mensagem pronta e link do WhatsApp saem sem valor', '', 'app'], ['Baixar os dados? Pede confirmação antes', 'trava', 'app'], ['O olho esconde, não tranca: quem tranca é o banco', 'fim', 'banco']], verbos: ['esconde', 'e até', 'mas', 'lembre'] },
  { nome: 'Levar ou apagar os dados', passos: [['Abre a aba Privacidade', '', 'casal'], ['Baixa os dados da família num arquivo', '', 'casal'], ['Para apagar a família, precisa escrever o nome dela', 'trava', 'casal'], ['Apaga só pela função própria, nunca direto pela tela', 'fim', 'banco']], verbos: ['pode', 'ou', 'e então'] },
];

const uso2 = [
  { nome: 'O dia do Escritório', passos: [['Monta o dia de cada funcionário', '', 'banco'], ['Cada um confere o dado da sua aba', '', 'esc'], ['Avisa em balão de fala no Início, com a marca "Novo"', '', 'esc'], ['Responde pelo próprio balão', '', 'familia'], ['Às 19h, aviso no celular, sem valor e sem nome', 'fim', 'app']], verbos: ['entrega', 'se achar', 'espera', 'e ainda'] },
  { nome: 'Um lembrete', passos: [['Passa o lembrete para a Secretária', '', 'familia'], ['Na hora marcada, pergunta no Início e no Escritório', '', 'esc'], ['Fez, ou marca outro dia?', 'trava', 'familia'], ['Sem resposta, lembra de novo todo dia', '', 'esc'], ['Feito: o lembrete sai da lista', 'fim', 'app']], verbos: ['guarda', 'pergunta', 'se não', 'até'] },
  { nome: 'A feira da semana', passos: [['Registra a feira feita na aba Casa', '', 'equipe'], ['Anexa a nota, ou marca "sem nota"', '', 'equipe'], ['Conta o estoque: o que acabou e o que tem pouco', '', 'equipe'], ['Ajudante da Feira pergunta só o que falta, a partir de segunda às 18h', '', 'esc'], ['Semana passou do valor combinado? Ele avisa', 'fim', 'esc']], verbos: ['pede a', 'depois', 'confere', 'e ainda'] },
  { nome: 'Prestadores e gás', passos: [['Cadastra o prestador e o dia dele', '', 'casal'], ['Na véspera, o Comprador deixa a mensagem pronta', '', 'esc'], ['No dia, às 17h, pergunta se ele veio', 'trava', 'esc'], ['Gás: avisa 5 dias antes de acabar, pela média das trocas', 'fim', 'esc']], verbos: ['na véspera', 'no dia', 'e o gás'] },
  { nome: 'A folha de quem ajuda', passos: [['Cadastra quem ajuda: salário, férias e 13º', '', 'casal'], ['Do dia 01 ao 07, lembra a guia mensal do governo', '', 'esc'], ['No dia do salário, pergunta se foi pago', 'trava', 'esc'], ['Marca "Cheguei" na aba Casa', '', 'equipe'], ['Ajudante de Presença mostra os dias anotados', 'fim', 'esc']], verbos: ['todo mês', 'e no dia', 'enquanto', 'vira'] },
  { nome: 'Cartão e fatura', passos: [['Cadastra o cartão: dia que fecha e dia que vence', '', 'casal'], ['Compra no dia do fechamento ou depois vai para a fatura seguinte', '', 'app'], ['Analista de Cartão soma as compras e diz quanto vem', '', 'esc'], ['Lembra 3 dias antes de vencer, até você dizer que pagou', '', 'esc'], ['Valor do banco não bate com a soma? Ele avisa', 'fim', 'esc']], verbos: ['separa', 'soma', 'lembra', 'confere'] },
  { nome: '"E se eu comprar?"', passos: [['Abre "E se eu comprar?" na aba Cartões', '', 'casal'], ['Digita o valor da compra', '', 'casal'], ['Cada parcela sai do limite no dia 1 do mês em que a fatura vence', '', 'app'], ['Resposta: cabe no limite, ou cabe sem mexer na reserva', 'fim', 'app']], verbos: ['informa', 'calcula', 'responde'] },
];

const uso3 = [
  { nome: 'Guardar dinheiro', passos: [['Diz onde o dinheiro está e em nome de quem', '', 'casal'], ['Informa a taxa que aparece no banco: "100% do CDI"', '', 'casal'], ['Gestor do Guardado calcula o que rendeu em cada dia útil, já sem o imposto', '', 'esc'], ['Dia 01: pede para conferir o valor no app do banco', 'trava', 'esc'], ['Avisa 15 dias antes de a aplicação vencer', 'fim', 'esc']], verbos: ['e', 'entrega ao', 'todo mês', 'e ainda'] },
  { nome: 'Dinheiro na rua', passos: [['Anota o que saiu para um negócio e tem que voltar', '', 'casal'], ['Diz com quem está e até quando volta', '', 'casal'], ['Fica fora do total guardado e do plano de 2029', 'trava', 'app'], ['Gestor avisa 15 dias antes, no dia e depois que passou', '', 'esc'], ['Voltou: "Guardar em" devolve ao guardado de 1 vez', 'fim', 'casal']], verbos: ['informa', 'enquanto', 'vigia', 'ao voltar'] },
  { nome: 'Aluguel que atrasa', passos: [['Imóvel alugado tem um caderno em Guardado', '', 'app'], ['Marca "chegou", mês a mês', '', 'casal'], ['Passou do dia combinado: fica atrasado', 'trava', 'app'], ['"Não me pagou": providência e quem cuida', '', 'casal'], ['Plano e Início param de contar com ele até voltar', 'fim', 'app']], verbos: ['abre e', 'se não', 'registra', 'e então'] },
  { nome: 'A reserva', passos: [['Combina a reserva: o dinheiro que nunca se gasta', '', 'casal'], ['Guardião da Reserva compara com o livre do mês', '', 'esc'], ['Livre menor que a reserva: avisa na hora', 'trava', 'esc'], ['Pergunta de onde o dinheiro volta e lembra no dia marcado', 'fim', 'esc']], verbos: ['entrega ao', 'se cair', 'e então'] },
  { nome: 'Um desejo', passos: [['Cadastra o desejo e quanto custa', '', 'familia'], ['Diz se o dinheiro volta depois ou não', '', 'familia'], ['O guardado fica acima do piso? A renda cobre o mês?', 'trava', 'app'], ['Resposta em 1 frase: cabe, cabe mas tira da renda, ou não cabe', '', 'app'], ['Consultora de Desejos acompanha o combinado', 'fim', 'esc']], verbos: ['informa', 'testa', 'responde', 'passa à'] },
  { nome: 'Uma viagem', passos: [['Abre Viagens: a próxima viagem no topo', '', 'casal'], ['Segue a lista do que fazer antes de ir', '', 'casal'], ['Custo por parte: 1 dia por pessoa, 1 noite por quarto', '', 'app'], ['Gasto da viagem leva etiqueta, até em moeda de fora', '', 'casal'], ['Mapa dos lugares onde já foram abre por link', 'fim', 'app']], verbos: ['prepara', 'calcula', 'e depois', 'guarda'] },
  { nome: 'Rumo a 2029', passos: [['Informa o saldo da conta e o dia em que conferiu', '', 'casal'], ['Cadastra o que tem data para entrar: contrato, salário, investimento', '', 'casal'], ['No mês previsto, o Tesoureiro pergunta se entrou; atrasou, muda o mês', '', 'esc'], ['Número velho muda de cor: verde até 30 dias, vermelho depois de 60', '', 'app'], ['Até dez/2028 conta o salário; depois, só o que rende', 'fim', 'app']], verbos: ['e', 'entrega ao', 'vigia', 'responde'] },
];

const time = [
  { nome: 'Pegar trabalho da fila', passos: [['Abre a fila, em docs/FILA.md', '', 'time'], ['Pega o primeiro item livre, de cima para baixo', '', 'time'], ['Item que espera o dono: pula e anota a pergunta', 'trava', 'time'], ['Termina com a verificação passando e 1 commit enviado', '', 'time'], ['Move o item para "Feito", com a data', 'fim', 'time']], verbos: ['escolhe', 'mas', 'faz e', 'por fim'] },
  { nome: 'Mudança grande', passos: [['Mais de 3 arquivos, ou tela, banco, login ou privacidade', 'trava', 'time'], ['Plano de 5 linhas, com os arquivos', '', 'time'], ['Resposta do dono', 'pode', 'dono'], ['Programa no ramo de trabalho, por trecho', '', 'time'], ['1 commit por etapa que passa na verificação', 'fim', 'time']], verbos: ['pede', 'espera', 'libera', 'salva em'] },
  { nome: 'Redesenhar uma tela', passos: [['Inventário numerado de tudo o que a tela faz hoje', '', 'time'], ['Nova aparência, mesmas funções', '', 'time'], ['Conferência item a item: mantido, movido ou removido', '', 'time'], ['Algo precisa sair? Só com autorização do dono', 'pode', 'dono'], ['Números do inventário batem', 'fim', 'time']], verbos: ['depois', 'confere', 'se faltar', 'e fecha'] },
  { nome: 'Dizer que está pronto', passos: [['Verificação: tipos, padrão, formatação e testes', '', 'time'], ['Prints em 1280 e 375, com valores à vista e escondidos', '', 'time'], ['Revisão de quem só viu o código e o pedido', '', 'time'], ['Relatório de entrega, com 14 itens', '', 'time'], ['Prévia para o dono olhar', 'fim', 'dono']], verbos: ['mais', 'mais', 'vira', 'e gera'] },
  { nome: 'Publicar para a família', passos: [['Olha a prévia', '', 'dono'], ['"Sim" vale como "pode" para aquela versão, e só ela', 'pode', 'dono'], ['Vai para o ramo fase-final', '', 'time'], ['Site no ar atualiza', '', 'app'], ['Abre o app no iPhone', 'fim', 'familia']], verbos: ['aprova', 'libera', 'publica', 'chega a'] },
  { nome: 'Mudar o banco', passos: [['Rascunho da mudança, com o desfazer junto', '', 'time'], ['Teste fora do banco real: pode rodar 2 vezes sem estragar', '', 'time'], ['"Pode" do dono', 'pode', 'dono'], ['Aplica no banco real', '', 'dono'], ['Cópia da mudança guardada em banco/migracoes', 'fim', 'time']], verbos: ['testa', 'espera', 'libera', 'guarda'] },
  { nome: 'Teste que falha', passos: [['Um teste falhou na verificação', '', 'time'], ['Corrige o código, nunca o teste', '', 'time'], ['Mexer no teste? Só com o "pode" do dono', 'pode', 'dono'], ['Função que o dono pediu de volta ganha um teste-trava', '', 'time'], ['A dívida de avisos só pode cair', 'fim', 'time']], verbos: ['manda', 'e se', 'e ainda', 'e sempre'] },
];

const processos = [
  { titulo: 'Processos: <em>entrar e anotar</em>', curto: 'Entrar e anotar', lead: 'O dia a dia de quem usa, etapa por etapa. Leia cada linha da esquerda para a direita. A etiqueta em cima de cada balão diz quem faz aquela etapa.', lista: uso1 },
  { titulo: 'Processos: <em>a casa e o Escritório</em>', curto: 'A casa e o Escritório', lead: 'Como a casa roda e como os funcionários do Escritório avisam. A etiqueta "Escritório" marca o que um funcionário de desenho faz sozinho.', lista: uso2 },
  { titulo: 'Processos: <em>guardar e planejar</em>', curto: 'Guardar e planejar', lead: 'O dinheiro guardado, o que saiu e tem que voltar, e o plano até 2029. São as abas que só o casal abre, mais Desejos.', lista: uso3 },
  { titulo: 'Processos <em>do time</em>', curto: 'Do time', lead: 'Como uma ideia vira mudança no app sem estragar o que já existe. Vermelho é onde o trabalho para e espera o dono.', lista: time },
];

// Rotinas: o que roda sozinho e quando. Cada parada é [posição, quem, o que faz].
const rotinas = {
  dia: [
    [7, 'Fim do silêncio', 'avisos de prazo voltam'],
    [17, 'Comprador', 'no dia do prestador, pergunta se ele veio'],
    [18, 'Ajudante da Feira', 'na segunda, começa a perguntar da feira'],
    [19, 'Aviso no celular', 'todo dia, sem valor e sem nome'],
    [20, 'Contador', 'sem gasto anotado no dia, ele pergunta'],
    [22, 'Silêncio', 'até as 7h, só passa o que vence no dia'],
  ],
  semana: {
    feira: ['Segunda, 18h · Ajudante da Feira', 'começa a perguntar: feira feita? nota guardada? estoque contado?'],
    faixa: '1 pergunta por vez, e só a que falta',
    fim: ['Qualquer dia · Ajudante da Feira', 'a semana passou do valor combinado? Avisa'],
    prestador: [['Véspera do prestador', 'Comprador deixa a mensagem pronta'], ['Dia do prestador, 17h', 'Comprador pergunta se ele veio']],
  },
  mes: {
    dia1: [['Contador', 'fecha o mês e diz quanto sobrou'], ['Gestor do Guardado', 'pede para conferir o valor no banco'], ['Cartões', 'cada parcela sai do limite do mês em que a fatura vence']],
    faixa: ['Dia 01 a 07 · Folha da Casa', 'lembra a guia mensal do governo'],
    soltos: [['Dia do salário de cada pessoa', 'Folha da Casa pergunta se foi pago'], ['Mês previsto de cada recebimento', 'Tesoureiro pergunta se o dinheiro entrou']],
  },
  prazo: [
    ['1 mês antes', [['Analista de Cartão', 'anuidade do cartão']]],
    ['15 dias antes', [['Gestor do Guardado', 'aplicação que vence e dinheiro na rua que tem que voltar']]],
    ['5 dias antes', [['Comprador', 'gás acabando, pela média das últimas trocas']]],
    ['3 dias antes', [['Analista de Cartão', 'fatura vencendo, até você dizer que pagou']]],
    ['No dia', [['Secretária', 'lembrete, na hora marcada'], ['Gestor do Guardado', 'dinheiro na rua: aviso próprio']]],
    ['Depois', [['Secretária', 'lembra de novo todo dia'], ['Aluguel', 'fica atrasado pelo dia combinado'], ['Gestor do Guardado', 'avisa que o prazo passou']]],
  ],
  semHora: [
    'Secretária pergunta na hora que você marcou no lembrete',
    'Gestor do Guardado calcula o rendimento em cada dia útil',
    'Guardião da Reserva avisa na hora em que o livre fica menor que a reserva',
  ],
};

const aindaForaDoMapa = [
  'os processos dos 2 painéis antigos, Parcelas e Milhas',
  'o que mudou depois de 22/11, quando a fila parou',
  'o caminho de quando dá errado em cada processo',
  'o que só o dono e Andreza sabem e não está escrito',
];

module.exports = { processos, rotinas, aindaForaDoMapa };

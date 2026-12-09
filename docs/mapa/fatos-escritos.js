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
  { nome: 'Criar a família', erro: ['Já criou 3 famílias: o banco não deixa criar outra', 'banco'], passos: [['Entra com o e-mail e o código de 6 números', '', 'casal'], ['Dá o nome da família: quem cria vira casal', '', 'casal'], ['Primeiro uso: informa a renda e os limites', '', 'casal'], ['Convida mais gente, se quiser', '', 'casal'], ['Início, com o resumo de hoje', 'fim', 'app']], verbos: ['cria', 'abre o', 'e pode', 'leva ao'] },
  { nome: 'Entrar por convite', erro: ['Código errado ou vencido: confira ou peça outro', 'app'], passos: [['Convida em Família e ajustes e escolhe: adulto ou filho', '', 'casal'], ['WhatsApp abre com a mensagem pronta', '', 'casal'], ['Entra com o mesmo e-mail do convite e o código de 6 números', 'trava', 'familia'], ['Cai direto no Início, sem o primeiro uso', 'fim', 'app']], verbos: ['manda por', 'chega e', 'e então'] },
  { nome: 'Chamar o Assessor da Casa', erro: ['Código errado 5 vezes: o convite morre, peça outro', 'banco'], passos: [['Toca em "Gerar código" na aba Casa', '', 'casal'], ['Mostra 1 link e 1 código de 4 números: vale 24 horas e 1 uso', '', 'app'], ['WhatsApp abre com a mensagem pronta: o app nunca envia sozinho', '', 'casal'], ['Abre o link e digita o código', 'trava', 'equipe'], ['Vê Casa e Privacidade, sem nenhum valor', 'fim', 'equipe']], verbos: ['gera', 'abre o', 'recebe', 'entra e'] },
  { nome: 'Anotar um gasto', erro: ['Gasto recusado pelo banco de dados: mostra o motivo', 'app'], passos: [['Abre o Anotar pela tela ou pelo atalho do ícone', '', 'familia'], ['Digita o gasto ou tira foto do cupom, que a IA lê', '', 'familia'], ['Tocou 2 vezes? Grava 1 vez só', 'trava', 'banco'], ['Sem internet, fica no celular e é reenviado depois', '', 'app'], ['Aparece em Gastos e entradas, com Desfazer', 'fim', 'app']], verbos: ['escolhe', 'salva', 'sem rede', 'entra em'] },
  { nome: 'Colar o extrato do banco', erro: ['Nada lido no texto: copie data e valor e cole de novo', 'app'], passos: [['Copia o extrato no app do seu banco', '', 'casal'], ['Cola no Anotar: texto, CSV ou OFX', '', 'casal'], ['Sugere o limite de cada gasto', '', 'app'], ['Gasto repetido não é salvo de novo', 'trava', 'app'], ['Mês atualizado em Gastos e entradas', 'fim', 'app']], verbos: ['cola', 'lê e', 'confere', 'fecha em'] },
  { nome: 'O limite do mês', erro: ['Limite de outro adulto: o banco não deixa mudar', 'banco'], passos: [['Cada adulto define o próprio limite, o da Casa e o dos filhos', '', 'casal'], ['Vale do mês atual em diante: mês fechado não muda', 'trava', 'banco'], ['Assistente do Orçamento acompanha limite e gastos', '', 'esc'], ['Meu orçamento mostra limite, sobra e metas', '', 'app'], ['Dia 01: o Contador fecha o mês e diz quanto sobrou', 'fim', 'esc']], verbos: ['grava', 'passa ao', 'mostra em', 'até o'] },
  { nome: 'Fechar o olho', erro: ['Olho fechado: o convite da Casa não sai, pede para abrir', 'app'], passos: [['Toca no olho, em qualquer tela', '', 'familia'], ['Some número, nome, gráfico e barra', '', 'app'], ['Mensagem pronta e link do WhatsApp saem sem valor', '', 'app'], ['Baixar os dados? Pede confirmação antes', 'trava', 'app'], ['O olho só esconde. Quem bloqueia é o banco de dados', 'fim', 'banco']], verbos: ['esconde', 'e até', 'mas', 'lembre'] },
  { nome: 'Levar ou apagar os dados', erro: ['Nome digitado diferente: o botão de apagar fica travado', 'app'], passos: [['Abre a aba Privacidade', '', 'casal'], ['Baixa os dados da família num arquivo', '', 'casal'], ['Para apagar a família, precisa escrever o nome dela', 'trava', 'casal'], ['Apaga só pela função própria, nunca direto pela tela', 'fim', 'banco']], verbos: ['pode', 'ou', 'e então'] },
];

const uso2 = [
  { nome: 'O dia do Escritório', erro: ['Fila não carregou: avisa e oferece "Tentar de novo"', 'app'], passos: [['Monta o dia de cada funcionário', '', 'banco'], ['Cada um confere o dado da sua aba', '', 'esc'], ['Avisa em balão de fala no Início, com a marca "Novo"', '', 'esc'], ['Responde pelo próprio balão', '', 'familia'], ['Às 19h, aviso no celular, sem valor e sem nome', 'fim', 'app']], verbos: ['entrega', 'se achar', 'espera', 'e ainda'] },
  { nome: 'Um lembrete', erro: ['Data fora de hoje até 5 anos: o banco recusa', 'banco'], passos: [['Passa o lembrete para a Secretária', '', 'casal'], ['Na hora marcada, pergunta no Início e no Escritório', '', 'esc'], ['Fez, ou marca outro dia?', 'trava', 'casal'], ['Sem resposta, lembra de novo todo dia', '', 'esc'], ['Feito: o lembrete sai da lista', 'fim', 'app']], verbos: ['guarda', 'pergunta', 'se não', 'até'] },
  { nome: 'A feira da semana', erro: ['Sem nota e sem motivo: o banco pede o porquê', 'banco'], passos: [['Registra a feira feita na aba Casa', '', 'equipe'], ['Anexa a nota, ou marca "sem nota"', '', 'equipe'], ['Conta o estoque: o que acabou e o que tem pouco', '', 'equipe'], ['Ajudante da Feira pergunta só o que falta, a partir de segunda às 18h', '', 'esc'], ['Semana passou do valor combinado? Ele avisa', 'fim', 'esc']], verbos: ['pede a', 'depois', 'confere', 'e ainda'] },
  { nome: 'Prestadores e gás', erro: ['Prestador saiu do cadastro: avisa que não existe mais', 'app'], passos: [['Cadastra o prestador e o dia dele', '', 'casal'], ['Na véspera, o Comprador deixa a mensagem pronta', '', 'esc'], ['No dia, às 17h, pergunta se ele veio', 'trava', 'esc'], ['Gás: avisa 5 dias antes de acabar, pela média das trocas', 'fim', 'esc']], verbos: ['na véspera', 'no dia', 'e o gás'] },
  { nome: 'A folha de pagamento', passos: [['Cadastra quem ajuda: salário, férias e 13º', '', 'casal'], ['Do dia 01 ao 15, lembra a guia do governo, que vence dia 07', '', 'esc'], ['No dia do salário, pergunta se foi pago', 'trava', 'esc'], ['Marca "Cheguei" na aba Casa', '', 'equipe'], ['Ajudante de Presença mostra os dias anotados', 'fim', 'esc']], verbos: ['todo mês', 'e no dia', 'enquanto', 'vira'] },
  { nome: 'Cartão e fatura', erro: ['Faltou uma leitura: ele não afirma que você não pagou', 'esc'], passos: [['Cadastra o cartão: dia que fecha e dia que vence', '', 'casal'], ['Compra no dia do fechamento ou depois vai para a fatura seguinte', '', 'app'], ['Analista de Cartão soma as compras e diz quanto vem', '', 'esc'], ['Lembra 3 dias antes de vencer, até você dizer que pagou', '', 'esc'], ['Fatura não bate com a soma dele? Ele avisa', 'fim', 'esc']], verbos: ['separa', 'soma', 'lembra', 'confere'] },
  { nome: '"E se eu comprar?"', erro: ['Não cabe: diz quanto mexe na reserva, e nada é gravado', 'app'], passos: [['Abre "E se eu comprar?" na aba Cartões', '', 'casal'], ['Digita o valor da compra', '', 'casal'], ['Cada parcela sai do limite no dia 1 do mês em que a fatura vence', '', 'app'], ['Resposta: cabe no limite, ou quanto mexe na reserva', 'fim', 'app']], verbos: ['informa', 'calcula', 'responde'] },
];

const uso3 = [
  { nome: 'Guardar dinheiro', erro: ['Taxa sem número: pede algo como 100 ou 110', 'app'], passos: [['Diz onde o dinheiro está e em nome de quem', '', 'casal'], ['Informa a taxa da aplicação: "100% do CDI"', '', 'casal'], ['Gestor do Guardado calcula o que rendeu em cada dia útil, já sem o imposto', '', 'esc'], ['Dia 01: pede para conferir o valor na sua conta', 'trava', 'esc'], ['Avisa 15 dias antes de a aplicação vencer', 'fim', 'esc']], verbos: ['e', 'entrega ao', 'todo mês', 'e ainda'] },
  { nome: 'Dinheiro na rua', passos: [['Anota o que saiu para um negócio e tem que voltar', '', 'casal'], ['Diz com quem está e até quando volta', '', 'casal'], ['Não conta como guardado até voltar', 'trava', 'app'], ['Gestor avisa 15 dias antes, no dia e depois que passou', '', 'esc'], ['Voltou: "Guardar em" devolve ao guardado de 1 vez', 'fim', 'casal']], verbos: ['informa', 'enquanto', 'vigia', 'ao voltar'] },
  { nome: 'Aluguel que atrasa', erro: ['Aviso do atraso no Início: a fila diz que falta ligar', 'time'], passos: [['Imóvel alugado tem um caderno em Guardado', '', 'app'], ['Marca "chegou", mês a mês', '', 'casal'], ['Passou do dia combinado: fica atrasado', 'trava', 'app'], ['"Não me pagou": providência e quem cuida', '', 'casal'], ['Plano e Início param de contar com ele até voltar', 'fim', 'app']], verbos: ['abre e', 'se não', 'registra', 'e então'] },
  { nome: 'A reserva', erro: ['Valor da reserva digitado errado: pede para conferir', 'app'], passos: [['Combina a reserva: o dinheiro que nunca se gasta', '', 'casal'], ['Guardião da Reserva compara com o livre do mês', '', 'esc'], ['Livre menor que a reserva: avisa na hora', 'trava', 'esc'], ['Pergunta de onde o dinheiro volta e lembra no dia marcado', 'fim', 'esc']], verbos: ['entrega ao', 'se cair', 'e então'] },
  { nome: 'Um desejo', erro: ['Conta não fecha: pede para conferir valor e meses', 'app'], passos: [['Cadastra o desejo e quanto custa', '', 'familia'], ['Diz se o dinheiro volta depois ou não', '', 'familia'], ['O guardado fica acima do piso? A renda cobre o mês?', 'trava', 'app'], ['Resposta em 1 frase: cabe, cabe mas tira da renda, ou não cabe', '', 'app'], ['Consultora de Desejos acompanha o combinado', 'fim', 'esc']], verbos: ['informa', 'testa', 'responde', 'passa à'] },
  { nome: 'Uma viagem', erro: ['Câmbio inválido: confira o valor na moeda de fora', 'app'], passos: [['Abre Viagens: a próxima viagem no topo', '', 'casal'], ['Segue a lista do que fazer antes de ir', '', 'casal'], ['Custo por parte: 1 dia por pessoa, 1 noite por quarto', '', 'app'], ['Gasto da viagem leva etiqueta, até em moeda de fora', '', 'casal'], ['Mapa dos lugares onde já foram abre por link', 'fim', 'app']], verbos: ['prepara', 'calcula', 'e depois', 'guarda'] },
  { nome: 'Rumo a 2029', erro: ['A conta de 2029 não saiu: a tela mostra o motivo', 'app'], passos: [['Informa o saldo da conta e o dia em que conferiu', '', 'casal'], ['Cadastra o que tem data para entrar: contrato, salário, investimento', '', 'casal'], ['Passou o mês previsto: Tesoureiro pergunta, e você reagenda', '', 'esc'], ['Sem conferir, muda de cor: verde até 30 dias, âmbar até 60, vermelho', '', 'app'], ['Até dez/2028 conta o salário; depois, só o que rende', 'fim', 'app']], verbos: ['e', 'entrega ao', 'vigia', 'responde'] },
];

const time = [
  { nome: 'Pegar trabalho da fila', erro: ['Bateu em regra do dono: anota a pergunta e pula', 'time'], passos: [['Abre a fila, em docs/FILA.md', '', 'time'], ['Pega o primeiro item livre, de cima para baixo', '', 'time'], ['Item que espera o dono: pula e anota a pergunta', 'trava', 'time'], ['Termina com a verificação aprovada e 1 registro enviado', '', 'time'], ['Move o item para "Feito", com a data', 'fim', 'time']], verbos: ['escolhe', 'mas', 'faz e', 'por fim'] },
  { nome: 'Mudança grande', erro: ['Sem resposta do dono: o trabalho espera, não anda', 'time'], passos: [['Mais de 3 arquivos, ou tela, banco, login ou privacidade', 'trava', 'time'], ['Plano de 5 linhas. Item da fila já é plano aprovado', '', 'time'], ['Resposta do dono', 'pode', 'dono'], ['Programa na versão de trabalho, por trecho', '', 'time'], ['1 registro por etapa aprovada na verificação', 'fim', 'time']], verbos: ['pede', 'espera', 'libera', 'salva em'] },
  { nome: 'Redesenhar uma tela', erro: ['Inventário não bate: só fecha com remoção autorizada', 'dono'], passos: [['Inventário numerado de tudo o que a tela faz hoje', '', 'time'], ['Nova aparência, mesmas funções', '', 'time'], ['Conferência item a item: mantido, movido ou removido', '', 'time'], ['Algo precisa sair? Só com autorização do dono', 'pode', 'dono'], ['Números do inventário batem', 'fim', 'time']], verbos: ['depois', 'confere', 'se faltar', 'e fecha'] },
  { nome: 'Dizer que está pronto', erro: ['Item "não verifiquei" vazio: é sinal de alerta', 'dono'], passos: [['Verificação: as 4 conferências automáticas', '', 'time'], ['Prints de computador e de celular, com e sem valores', '', 'time'], ['Revisão de quem só viu o código e o pedido', '', 'time'], ['Relatório de entrega, com 14 itens', '', 'time'], ['Prévia para o dono olhar', 'fim', 'dono']], verbos: ['mais', 'mais', 'vira', 'e gera'] },
  { nome: 'Publicar para a família', passos: [['Olha a prévia', '', 'dono'], ['"Sim" libera só aquela versão', 'pode', 'dono'], ['Vai para a versão da família (ramo fase-final)', '', 'time'], ['Site no ar atualiza', '', 'app'], ['Abre o app no iPhone', 'fim', 'familia']], verbos: ['aprova', 'libera', 'publica', 'chega a'] },
  { nome: 'Mudar o banco', erro: ['Estragou: roda o desfazer. Se apaga dado, cópia antes', 'dono'], passos: [['Rascunho da mudança, com o desfazer junto', '', 'time'], ['Teste fora do banco real: pode rodar 2 vezes sem estragar', '', 'time'], ['"Pode" do dono', 'pode', 'dono'], ['Aplica no banco real', '', 'dono'], ['Cópia da mudança guardada em banco/migracoes', 'fim', 'time']], verbos: ['testa', 'espera', 'libera', 'guarda'] },
  { nome: 'Teste que falha', erro: ['Teste que falha só às vezes é defeito: tem que consertar', 'time'], passos: [['Um teste falhou na verificação', '', 'time'], ['Corrige o código, nunca o teste', '', 'time'], ['Mexer no teste? Só com o "pode" do dono', 'pode', 'dono'], ['O que o dono mandou voltar ganha teste que impede sumir', '', 'time'], ['Os avisos pendentes só podem diminuir', 'fim', 'time']], verbos: ['manda', 'e se', 'e ainda', 'e sempre'] },
];

// Falhas que valem para qualquer processo (codigo/src/app/useSessao.ts, api/erros.ts, api/prazo.ts, componentes/FalhasDeLeitura.tsx).
const falhasGerais = [
  'Sem internet: avisa e mostra o que já estava carregado; o gasto fica no celular',
  'Sessão caiu: "Sua sessão acabou. Entre de novo"',
  'Resposta não chegou em 15 segundos: "Confira antes de tentar de novo"',
  'Parte da tela não carregou: uma faixa avisa, e o resto da tela está certo',
  'Erro sem nome: mostra um código de diagnóstico',
];
const deUso = [...uso1, ...uso2, ...uso3];
const pega = nomes => nomes.map(n => { const p = deUso.find(q => q.nome === n); if (!p) throw new Error('processo não achado: ' + n); return p; });
const processos = [
  { titulo: 'Processos: <em>entrar e proteger</em>', curto: 'Entrar e proteger', lead: 'Como alguém entra na Central e como o que é da família fica protegido. A etiqueta em cima de cada balão diz quem faz aquela etapa.', lista: pega(['Criar a família', 'Entrar por convite', 'Chamar o Assessor da Casa', 'Fechar o olho', 'Levar ou apagar os dados']), rodape: falhasGerais },
  { titulo: 'Processos: <em>anotar e gastar</em>', curto: 'Anotar e gastar', lead: 'O dia a dia do dinheiro que sai: anotar, conferir o limite, o cartão e a pergunta antes de comprar. Leia cada linha da esquerda para a direita.', lista: pega(['Anotar um gasto', 'Colar o extrato do banco', 'O limite do mês', 'Cartão e fatura', '"E se eu comprar?"', 'Um desejo']) },
  { titulo: 'Processos: <em>a casa e o Escritório</em>', curto: 'A casa e o Escritório', lead: 'Como a casa roda e como os funcionários do Escritório avisam. A etiqueta "Escritório" marca o que um funcionário de desenho faz sozinho.', lista: pega(['O dia do Escritório', 'Um lembrete', 'A feira da semana', 'Prestadores e gás', 'A folha de pagamento']) },
  { titulo: 'Processos: <em>guardar e planejar</em>', curto: 'Guardar e planejar', lead: 'O dinheiro guardado, o que saiu e tem que voltar, e o plano até 2029. São as abas que só o casal abre.', lista: pega(['Guardar dinheiro', 'Dinheiro na rua', 'Aluguel que atrasa', 'A reserva', 'Uma viagem', 'Rumo a 2029']) },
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
    dia1: [['Contador', 'fecha o mês e diz quanto sobrou'], ['Gestor do Guardado', 'pede para conferir o valor na sua conta'], ['Cartões', 'cada parcela sai do limite do mês em que a fatura vence']],
    faixa: ['Dia 01 a 15 · Folha da Casa', 'lembra a guia do governo, que vence dia 07'],
    soltos: [['Dia do salário de cada pessoa', 'Folha da Casa pergunta se foi pago'], ['Passou o mês previsto de um recebimento', 'Tesoureiro pergunta se entrou ou se adia']],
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
  'o que só o dono e Andreza sabem e não está escrito',
  'a ficha da Folha da Casa no app diz dia 01 a 07; o banco de dados, 01 a 15',
  'falta o processo de saída: assessor que sai, filho que vira adulto',
  'onde o site é publicado: 3 documentos dizem coisas diferentes',
  'enviar o código pede "pode"? 2 manuais se contradizem',
  '"E se eu comprar?" existe no app e no Parcelas: qual vale?',
  '3 processos sem "se der errado" escrito: folha de pagamento, dinheiro na rua e publicar',
];

// O que reparar na folha "quem abre o quê" (conferido em rotas.ts, Casa.tsx, Ajustes.tsx e nas mudanças do banco).
const notasPapeis = [
  'Dono do produto é uma marca no login, não um papel: só ele abre o Painel',
  'Filhos veem menos na Casa: só a lista e o gás, sem valor',
  '8 recebem o dia do banco de dados; o app calcula os outros 11',
];

// Para quem programa (CLAUDE.md, codigo/LEIA-ME.md, docs/FILA.md).
const programar = {
  primeiroDia: [
    'Ler o CLAUDE.md: regras duras e comandos',
    'Ler nas orientações só a parte do assunto da tarefa',
    'Rodar com dados de exemplo, na pasta codigo: npx vite --mode exemplo',
    'Conferir tudo, na pasta codigo: npm run verificar',
    'Trabalhar só no ramo de trabalho: pergunte ao dono qual é',
    'Pegar o 1º item livre da fila, em docs/FILA.md',
    'Fechar com a verificação, 1 commit e o item em "Feito"',
  ],
  ondeFica: [
    'A fila diz: pasta app do ramo fase-final, e cita a Vercel',
    'Os 2 manuais dizem: GitHub Pages',
    'Não bate: confirmar com o dono',
  ],
};

module.exports = { processos, rotinas, aindaForaDoMapa, notasPapeis, programar };

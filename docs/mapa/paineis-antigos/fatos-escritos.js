// Fatos do mapa que são texto, não contagem. Tudo lido no ramo main do repositório:
// README.md, parcelas/index.html, milhas/index.html, banco/rascunhos/*.sql e o histórico de commits.
// Nenhum valor em reais, saldo, nome de filho, e-mail, senha ou identificador do banco entra aqui.
//
// Cada passo é [texto, tipo, quem].
//   tipo: '' etapa · 'trava' condição · 'pode' espera o dono · 'fim' onde o processo chega
//   quem: dono · pessoa (quem usa) · painel · banco · time (quem programa) · rot (rotina)
// Entre 2 passos vai 1 verbo.

const parcelas = [
  { nome: 'Cadastrar um cartão', passos: [['Abre Ajustes: cartões, base e reserva', '', 'dono'], ['Nome, dia do vencimento e quantos dias antes fecha', '', 'dono'], ['Dia de 1 a 31 e fecha de 1 a 20 dias antes?', 'trava', 'painel'], ['Coleção cartoes, no banco', '', 'banco'], ['Cada compra cai no mês certo da fatura', 'fim', 'painel']], verbos: ['informa', 'confere', 'grava em', 'e assim'] },
  { nome: 'Lançar uma compra', passos: [['Toca em Lançar compra e escolhe 1 dos 3 tipos', '', 'dono'], ['7 campos: valor, parcelas, cartão, data, de quem e mais 2', '', 'dono'], ['Em que fatura a 1ª parcela pesa?', 'trava', 'painel'], ['Coleção compras, no banco', '', 'banco'], ['Barras dos 12 meses e o livre do mês se refazem', 'fim', 'painel']], verbos: ['preenche', 'calcula', 'grava em', 'refaz'] },
  { nome: '"E se eu comprar?"', passos: [['Digita o valor total e as parcelas, de 1 a 12', '', 'dono'], ['Cabe no pior mês, sem furar a reserva?', 'trava', 'painel'], ['Não cabe: sugere mais parcelas ou o mês em que cabe', '', 'painel'], ['Cabe: farol verde ou amarelo e o novo "pode comprometer"', '', 'painel'], ['Escolhe: Comprar, Pensar 48h ou Descartar', 'fim', 'dono']], verbos: ['testa', 'se não', 'se sim', 'decide'] },
  { nome: 'Pensar 48h', passos: [['Toca em Pensar 48h no simulador', '', 'dono'], ['Coleção espera, com a hora em que guardou', '', 'banco'], ['Bloco Em espera pergunta: "Ainda quer?"', '', 'painel'], ['Passou de 7 dias? Some sozinho da tela', 'trava', 'painel'], ['Simular de novo, ou Descartar', 'fim', 'dono']], verbos: ['guarda em', 'mostra no', 'até', 'ou'] },
  { nome: 'Fechar a fatura', passos: [['Cartão fechou: aviso "Falta o total da fatura"', '', 'painel'], ['Digita o total da fatura daquele cartão', '', 'dono'], ['Total menos as parcelas lançadas = à vista no cartão', '', 'painel'], ['À vista passou da reserva do dia a dia?', 'trava', 'painel'], ['O que passou já sai do livre do mês', 'fim', 'painel']], verbos: ['pede', 'desconta', 'compara', 'se passou'] },
  { nome: 'Antecipar, cancelar ou estornar', passos: [['Toca na compra: abrem até 6 ações', '', 'dono'], ['Antecipar: digita o valor que o banco cobrou', '', 'dono'], ['Cancelar: só parar, ou estornar tudo?', 'trava', 'dono'], ['Estorno: lança só quando aparecer na fatura', '', 'dono'], ['Parcelas param e o crédito entra na fatura escolhida', 'fim', 'painel']], verbos: ['escolhe', 'ou', 'ou', 'grava'] },
  { nome: 'O resumo para a Central', passos: [['Qualquer mudança no painel', '', 'dono'], ['1,5 segundo depois, refaz a conta do mês', '', 'painel'], ['Mudou desde a última gravação?', 'trava', 'painel'], ['1 documento só: resumo atual', '', 'banco'], ['Rotina vai ler o resumo; hoje lê a versão arquivada', 'fim', 'rot']], verbos: ['dispara', 'compara', 'grava', 'entrega a'] },
];

const outros = [
  { nome: 'Milhas: vale a pena?', passos: [['Digita as milhas da oferta e escolhe 1 dos 4 programas', '', 'pessoa'], ['Milhas viram reais pelo preço do milheiro', '', 'painel'], ['Soma as taxas e põe ao lado do preço em dinheiro', '', 'painel'], ['Diferença de 10% ou mais?', 'trava', 'painel'], ['Vale em milhas, dá no mesmo ou pague em dinheiro', 'fim', 'painel']], verbos: ['traduz', 'soma', 'compara', 'responde'] },
  { nome: 'Milhas: descobrir o milheiro', passos: [['Diz quanto pagou e quantas milhas entraram, com o bônus', '', 'pessoa'], ['Calcula o preço de 1.000 milhas', '', 'painel'], ['Usar este valor: vai para o programa marcado', '', 'pessoa'], ['Tabela e veredito mudam na hora', 'fim', 'painel']], verbos: ['divide', 'oferece', 'refaz'] },
  { nome: 'Milheiro igual em todos os celulares', passos: [['Abre Milhas: a calculadora já funciona sem conta', '', 'pessoa'], ['Entrou na Central pelo formulário da aba?', 'trava', 'pessoa'], ['Milheiro da conta da família troca o do aparelho', '', 'banco'], ['Mudou o milheiro: grava 0,8 segundo depois', '', 'painel'], ['"Salvo na conta da família", com Sair desta conta', 'fim', 'painel']], verbos: ['se quiser', 'carrega', 'e depois', 'avisa'] },
  { nome: 'Entrar pela 1ª vez', passos: [['E-mail está na lista de convites?', 'trava', 'banco'], ['Dono cria o acesso: sai 1 senha provisória', '', 'dono'], ['Digita e-mail e senha na tela Entrar', '', 'pessoa'], ['Troca a senha: 8 letras ou números, no mínimo', 'trava', 'painel'], ['Painel abre com os dados da conta', 'fim', 'painel']], verbos: ['libera', 'passa a', 'obriga a', 'abre'] },
  { nome: 'Mudar quem acessa', passos: [['Rascunho da mudança, com o arquivo de desfazer junto', '', 'time'], ['"Pode" do dono', 'pode', 'dono'], ['Dono aplica no banco real', '', 'dono'], ['Regra de quem mexe: Andreza passa a abrir Milhas', '', 'banco'], ['Nenhuma tabela nova: o dado fica em docs', 'fim', 'banco']], verbos: ['espera', 'libera', 'muda a', 'sem criar'] },
  { nome: 'Publicar uma mudança', passos: [['Edita o arquivo em cima do que já existe', '', 'time'], ['Cópia local com banco simulado, nunca o real', '', 'time'], ['Celular de 390 px e computador sem rolar?', 'trava', 'time'], ['Registro da mudança, com mensagem clara', '', 'time'], ['Painel no ar, no mesmo endereço', 'fim', 'painel']], verbos: ['testa em', 'confere', 'salva em', 'publica'] },
  { nome: 'Migrar um painel antigo', passos: [['Lista o que já existe no banco e no repositório', '', 'time'], ['Copia os dados reais da página antiga para o banco', '', 'time'], ['Os números batem?', 'trava', 'time'], ['Página antiga vira aviso "mudou de endereço"', 'fim', 'time']], verbos: ['copia', 'confere', 'só então'] },
];

const processos = [
  { titulo: 'Processos do <em>Parcelas</em>', curto: 'do Parcelas', lead: 'O que o dono faz no painel, etapa por etapa. A etiqueta em cima de cada balão diz quem faz. Etiqueta preta: o banco.', lista: parcelas },
  { titulo: 'Processos: <em>Milhas, acesso e mudança</em>', curto: 'Milhas, acesso e mudança', lead: 'A calculadora, como alguém ganha acesso e como uma mudança chega ao painel. Vermelho: espera o dono. Etiqueta preta: o banco.', lista: outros },
];

// O que tem em cada bloco (tela) dos 2 painéis, quem abre e onde grava. Os nomes dos blocos são conferidos no código pelo montador.
// abre: dono · andreza · sem (sem conta). grava: nome da coleção, ou '' quando o bloco só mostra.
const blocos = [
  { painel: 'parcelas', nome: 'Entrar', curto: 'Entrar', tem: ['e-mail e senha', '1ª entrada troca a senha'], abre: ['dono'], grava: 'a conta' },
  { painel: 'parcelas', nome: 'Livre pra gastar', curto: 'Livre pra<br>gastar', tem: ['livre do mês', 'farol de 3 cores', 'pode comprometer'], abre: ['dono'], grava: 'resumo' },
  { painel: 'parcelas', nome: 'Em espera', curto: 'Em<br>espera', tem: ['compra guardada', 'some em 7 dias'], abre: ['dono'], grava: 'espera' },
  { painel: 'parcelas', nome: 'Os próximos 12 meses', curto: 'Próximos<br>12 meses', tem: ['1 barra por mês', 'parcelas, reserva e livre'], abre: ['dono'], grava: '' },
  { painel: 'parcelas', nome: 'Compras parceladas', curto: 'Compras<br>parceladas', tem: ['ativas, de 1 vez e quitadas', '6 ações por compra'], abre: ['dono'], grava: 'compras' },
  { painel: 'parcelas', nome: 'Lançar compra', curto: 'Lançar<br>compra', tem: ['3 tipos', 'de quem é', 'mês da 1ª parcela'], abre: ['dono'], grava: 'compras' },
  { painel: 'parcelas', nome: 'E se eu comprar?', curto: 'E se eu<br>comprar?', tem: ['cabe ou não cabe', 'Comprar, Pensar 48h, Descartar'], abre: ['dono'], grava: 'compras e espera' },
  { painel: 'parcelas', nome: 'Fatura do mês', curto: 'Fatura<br>do mês', tem: ['total por cartão', 'acha o que foi à vista'], abre: ['dono'], grava: 'faturas' },
  { painel: 'parcelas', nome: 'Quando alivia', curto: 'Quando<br>alivia', tem: ['mês em que cada parcela termina'], abre: ['dono'], grava: '' },
  { painel: 'parcelas', nome: 'Ajustes', curto: 'Ajustes', tem: ['cartões', 'base e reserva', 'mês com extra'], abre: ['dono'], grava: 'cartoes e painel' },
  { painel: 'milhas', nome: 'Quanto valem as milhas em reais', curto: 'Quanto<br>valem', tem: ['tabela de bolso', '4 programas'], abre: ['dono', 'andreza', 'sem'], grava: '' },
  { painel: 'milhas', nome: 'Vale a pena?', curto: 'Vale a<br>pena?', tem: ['veredito em 3 cores', 'de 1 a 12 pessoas'], abre: ['dono', 'andreza', 'sem'], grava: '' },
  { painel: 'milhas', nome: 'Nosso milheiro', curto: 'Nosso<br>milheiro', tem: ['preço de 1.000 milhas', 'conta de ajuda'], abre: ['dono', 'andreza', 'sem'], grava: 'config' },
  { painel: 'milhas', nome: 'Entrar', curto: 'Entrar', tem: ['dentro de Nosso milheiro', 'some depois de entrar'], abre: ['dono', 'andreza', 'sem'], grava: 'a conta' },
];

const papeis = [
  { id: 'dono', nome: 'Dono', resumo: 'vê e mexe em tudo' },
  { id: 'andreza', nome: 'Andreza', resumo: 'grava o milheiro na conta' },
  { id: 'sem', nome: 'Sem conta', resumo: 'só a calculadora, no aparelho' },
];

// O que roda sozinho. Nenhum horário do dia está escrito no código destes 2 painéis: só intervalos.
const rodaSozinho = [
  ['0,8 segundo', 'Milhas', 'depois de mudar o milheiro, grava na conta'],
  ['1,5 segundo', 'Parcelas', 'depois de qualquer mudança, refaz o resumo'],
  ['10 segundos', 'Parcelas', 'banco não respondeu: usa o que está no aparelho'],
  ['60 segundos', 'Parcelas', 'recarrega do banco, e também ao voltar para a tela'],
  ['48 horas', 'Parcelas', 'o nome do botão de pensar antes de comprar'],
  ['7 dias', 'Parcelas', 'compra em espera some sozinha da tela'],
  ['25 dias', 'Parcelas', 'é até quando cobra o total, depois que o cartão fecha'],
  ['Cerca de 7 dias', 'Banco', 'sem uso, o plano grátis pausa: os dados ficam'],
];

// A fila: as pendências do README, na ordem em que estão escritas. espera = o que falta vir de alguém.
const fila = [
  { nome: 'Tela de entrar na aba de Milhas', sub: 'o manual diz que falta; o código de 30/11 já tem', duvida: true },
  { nome: 'Migrar o Orçamento da Andreza', sub: 'espera o e-mail de quem vai usar', espera: true },
  { nome: 'Migrar a Feira da Casa', sub: 'espera o e-mail de quem vai usar', espera: true },
  { nome: 'Rotinas lerem o resumo no banco', sub: '"atualiza a Central" e "fecha o mês" ainda leem o painel antigo' },
  { nome: 'Banco pausado? É só reativar', sub: 'os dados ficam guardados' },
];

const porque = [
  'Painéis de dinheiro da família, com os dados guardados num banco só',
  'Regra de ouro: tela no repositório, dado no banco',
  'Mudar um painel é editar em cima do que existe',
];

const combinado = [
  'Antes de criar tabela ou painel, listar o que já existe',
  'Cada dado mora num lugar só',
  'Migração em 3 passos: copiar, conferir, só então trocar',
  'Cada conversa cuida da sua parte: ninguém cria tabela paralela',
  'Testar em cópia local, nunca no banco real',
  'Conferir celular de 390 px e computador',
];

const acesso = [
  'O banco decide quem vê e quem mexe: sem conta, nada',
  'Só cria conta quem está na lista de convites',
  'Conta nova nasce com senha provisória, trocada na 1ª entrada',
  'Parcelas: só o dono. Milhas: dono e Andreza gravam',
  'Sem conta, Milhas funciona e guarda só no aparelho',
  'O que muda ou apaga guarda a versão anterior no histórico',
];

const emAberto = {
  funciona: ['o manual diz que falta a tela de entrar em Milhas: o código de 30/11 já tem', 'Orçamento da Andreza e Feira ainda fora do banco', 'as regras da conta do Parcelas estão numa memória fora do repositório'],
  blocos: ['Parcelas tem "De quem" na compra, mas só o dono abre o painel', 'O manual não diz se Andreza vê o Parcelas: a tabela dele diz que não', 'Não li o banco: as coleções vêm do código e do manual'],
  tempo: ['manual sem atualização desde 30/11', 'quem aplicou a mudança de 27/11 no banco não está escrito', 'a fila não tem ordem nem dono de cada item'],
};

const aindaForaDoMapa = [
  'as regras de cálculo completas: o manual aponta para uma memória fora do repositório',
  'o que acontece quando dá errado em cada etapa',
  'os painéis Andreza, Feira e Caixa: ainda sem código neste ramo',
  'o que está gravado no banco hoje: não foi aberto',
];

module.exports = { processos, blocos, papeis, rodaSozinho, fila, porque, combinado, acesso, emAberto, aindaForaDoMapa };

// Junta os fatos do mapa da Central num arquivo só: dados-mapa.json.
// O que dá para contar sai direto do código (abas, papéis, funcionários, tabelas, testes, fila).
// O que é texto vem dos documentos do repositório, com a fonte ao lado.
// Uso: node docs/mapa/montar-dados.js [ramo]   (padrão: origin/claude/religar-escritorio)
// Só lê o repositório. Não abre banco, não lê dado da família.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAMO = process.argv[2] || 'origin/claude/religar-escritorio';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const ler = arq => git('show', `${RAMO}:${arq}`);
const arquivos = git('ls-tree', '-r', '--name-only', RAMO).split('\n').filter(Boolean);

// ---------- abas e papéis (codigo/src/componentes/menu.ts e codigo/src/lib/rotas.ts)
const menu = ler('codigo/src/componentes/menu.ts');
const abas = [...menu.matchAll(/\{ r: '([^']+)', nome: '([^']+)', icone: '[^']+', grupo: '([^']+)' \}/g)].map(m => ({ id: m[1], nome: m[2], grupo: m[3] }));
const rotas = ler('codigo/src/lib/rotas.ts');
const soCasal = rotas.match(/SO_CASAL: Rota\[\] = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map(s => s.replace(/'/g, ''));
for (const a of abas) {
  const abre = ['casal'];
  if (a.id !== 'painel' && !soCasal.includes(a.id)) abre.push('filhos');
  if (a.id === 'casa' || a.id === 'privacidade') abre.push('equipe');
  a.abre = abre;
  a.soDono = a.id === 'painel';
}

// ---------- o que tem em cada aba: seções com endereço próprio (codigo/src/app/destinos.ts) + documentos
const oQueTem = {
  inicio: ['resumo de hoje', 'avisos da equipe', 'em balão de fala'],
  lancamentos: ['o mês', 'anotar gasto', 'foto do cupom', 'colar extrato'],
  orcamento: ['limite e sobra', 'de cada pessoa', 'metas'],
  cartoes: ['cartões', 'fatura do mês'],
  casa: ['feira e estoque', 'gás', 'prestadores', 'folha da casa'],
  desejos: ['os desejos', 'o combinado', 'de cada um'],
  viagens: ['próxima viagem', 'lista antes de ir', 'custo por parte'],
  guardado: ['aplicações', 'imóveis e aluguel', 'dinheiro na rua'],
  planejamento: ['saldo', 'plano de 2029', 'recebimentos', 'contas do ano'],
  escritorio: ['a sala em 3D', 'tarefas', 'lembretes', 'histórico'],
  ajustes: ['quem está', 'na família', 'convites'],
  privacidade: ['o termo', 'olho fechado', 'avisos no celular'],
  painel: ['indicadores', 'de uso'],
};
for (const a of abas) a.tem = oQueTem[a.id] || [];

// ---------- funcionários do Escritório (codigo/src/lib/escritorio/equipe.ts)
const eq = ler('codigo/src/lib/escritorio/equipe.ts');
const campo = (b, k) => (b.match(new RegExp(`\\b${k}: '([^']+)'`)) || [])[1];
const blocos = eq.split(/\n\s*\{\n\s*id: '/).slice(1).map(b => "id: '" + b);
const funcionarios = blocos.map(b => ({
  id: campo(b, 'id'), nome: campo(b, 'nome'), curto: campo(b, 'curto') || campo(b, 'nome'), sala: campo(b, 'sala'), aba: campo(b, 'rota'),
  doBanco: /doBanco: true/.test(b),
}));
// o Ajudante dos Imóveis é declarado à parte (PERFIL_IMOVEIS) e entra na lista por referência
const im = eq.match(/PERFIL_IMOVEIS = \{([\s\S]*?)\} as const/);
if (im && !funcionarios.find(f => f.id === 'imoveis')) {
  funcionarios.push({ id: 'imoveis', nome: campo(im[1], 'nome'), curto: 'Imóveis', sala: campo(im[1], 'sala'), aba: 'guardado', doBanco: false });
}
const NOME_SALA = { caixa: 'Caixa', casa: 'Casa', cartoes: 'Cartões', patrimonio: 'Patrimônio', recepcao: 'Recepção', gestao: 'Gestão', apoio: 'Apoio' };
const salas = Object.keys(NOME_SALA).map(id => ({ id, nome: NOME_SALA[id], quem: funcionarios.filter(f => f.sala === id).map(f => f.nome) }));

// ---------- banco e testes
const sqls = arquivos.filter(a => a.startsWith('banco/migracoes/') && a.endsWith('.sql'));
const tabelas = new Set();
for (const a of sqls) for (const m of ler(a).matchAll(/create table (?:if not exists )?produto\.([a-z_]+)/g)) tabelas.add(m[1]);
const funcoesServidor = [...new Set(arquivos.filter(a => a.startsWith('banco/funcoes/')).map(a => a.split('/')[2]))];
const testes = arquivos.filter(a => a.startsWith('codigo/src/') && /\.test\.tsx?$/.test(a)).length;

// ---------- fila (docs/FILA.md)
const fila = ler('docs/FILA.md');
const secao = (titulo, prox) => fila.slice(fila.indexOf(titulo), fila.indexOf(prox));
const itens = txt => [...txt.matchAll(/^(\d+)\. \*\*([^*]+)\*\*([^\n]*)/gm)].map(m => ({ n: +m[1], titulo: m[2].trim(), resto: m[3] }));
const CURTO = {
  'Tornar o repositório privado no GitHub': 'Repositório privado',
  'Meta com ano escolhido pela família': 'Meta com ano escolhido',
  'Colar extrato sem internet': 'Colar extrato sem internet',
  'Dinheiro na rua no patrimônio': 'Dinheiro na rua no patrimônio',
  'Salário que caiu na conta vira "entrou"': 'Salário vira "entrou"',
  'Aluguel contado 2 vezes': 'Aluguel contado 2 vezes',
  'Simulações da vida real': 'Simulações da vida real',
  'Ajudante dos Imóveis na sala do Escritório': 'Ajudante dos Imóveis na sala',
  'Empresas': 'Empresas',
  'Investimentos além da renda fixa': 'Investimentos além da renda fixa',
  'Etiqueta sem internet': 'Etiqueta sem internet',
  'Aluguel no Escritório': 'Aluguel no Escritório',
  'Dividir o Anotar': 'Dividir o Anotar',
  'Teste instável': 'Teste instável',
  'Os 3 casos pendentes do motor de 2029': '3 casos do motor de 2029',
  'Verificação no GitHub fica verde': 'Verificação verde no GitHub',
  'Testes de navegador logados': 'Testes com banco de teste',
  'Aviso de erro': 'Aviso de erro no celular',
  'Notas de versão': 'Notas de versão',
};
const trecho = (nome, sub, a, b) => ({
  nome, sub,
  itens: itens(secao(a, b)).map(i => {
    if (!CURTO[i.titulo]) throw new Error('item da fila sem nome curto: ' + i.titulo);
    const texto = i.titulo + i.resto;
    return { n: i.n, nome: CURTO[i.titulo], esperaDono: /espera o dono|só o dono/.test(texto + fila.slice(fila.indexOf(i.titulo), fila.indexOf(i.titulo) + 400).split(/\n\d+\. /)[0]) };
  }),
});
const trechos = [
  trecho('Agora', 'pega o primeiro livre', '## 1. Agora', '## 2. Em seguida'),
  trecho('Em seguida', 'depois do Agora', '## 2. Em seguida', '## 3. Qualidade'),
  trecho('Qualidade', 'o código por dentro', '## 3. Qualidade', '## 4. Do dono'),
  { nome: 'Do dono', sub: 'não é programação', itens: [{ n: 1, nome: 'Regra das parcelas em 2029', esperaDono: true }, { n: 2, nome: 'Apagar ou não um arquivo antigo', esperaDono: true }] },
];
const dataFila = (fila.match(/Situação em (\d\d\/\d\d\/\d{4})/) || [])[1];

// ---------- ramos
const conta = (a, b) => +git('rev-list', '--count', `${a}..${b}`).trim();
const ultima = r => git('log', '-1', '--format=%ad', '--date=format:%d/%m', r).trim();
const ramos = {
  trabalho: { nome: RAMO.replace('origin/', ''), ultima: ultima(RAMO), soNele: conta('origin/fase-final', RAMO) },
  publicado: { nome: 'fase-final', ultima: ultima('origin/fase-final'), soNele: conta(RAMO, 'origin/fase-final') },
};

const D = {
  geradoEm: new Date().toISOString().slice(0, 10),
  lidoDoRamo: RAMO,
  sistema: {
    frase: 'App de dinheiro e de casa da família, que instala no iPhone pela web. A família anota, o banco guarda e 19 funcionários de desenho avisam o que precisa de atenção. São 13 abas e 3 papéis.',
    porque: [
      'Painéis de dinheiro da família, com os dados guardados num banco só',
      'Regra de ouro: 1 lugar para cada coisa. Telas no repositório, dados no banco',
      'O dono não programa: decide o produto e confere por prova',
    ],
    fontes: ['README.md', 'CLAUDE.md', 'codigo/LEIA-ME.md', 'codigo/docs/ORIENTACOES-PARA-PROGRAMADORES.md', 'docs/FILA.md'],
  },
  papeis: [
    { id: 'casal', nome: 'Casal', resumo: 'tudo da família', entra: 'código de 6 números que chega por e-mail' },
    { id: 'filhos', nome: 'Filhos', resumo: 'só o que é deles', entra: 'código de 6 números que chega por e-mail' },
    { id: 'equipe', nome: 'Equipe da casa', resumo: 'nunca vê dinheiro', entra: 'link e código de 4 números que o casal gera na aba Casa' },
  ],
  abas,
  escritorio: { total: funcionarios.length, doBanco: funcionarios.filter(f => f.doBanco).length, salas, funcionarios },
  dados: {
    banco: 'Supabase',
    tabelasDoApp: tabelas.size,
    funcoesServidor,
    funcoesTexto: 'lê a foto do cupom com IA, até 6 por minuto; avisa no celular todo dia às 19h, sem valor e sem nome',
    semInternet: 'o que foi anotado fica guardado e é reenviado depois, sem duplicar',
    paineisAntigos: 'Parcelas e Milhas, no ar pelo ramo main',
    arquivosDeTeste: testes,
  },
  publicar: [
    ['Ramo de trabalho', 'onde o time programa e salva'],
    ['Verificação', 'tipos, padrão, formatação e testes'],
    ['Prévia', 'link para olhar no celular'],
    ['O "pode" do dono', ''],
    ['Ramo fase-final', 'a versão que a família usa'],
    ['No iPhone', 'app que instala pela web'],
  ],
  regras: [
    'Quem ajuda na casa nunca vê dinheiro',
    'O olho fechado esconde tudo: número, nome e gráfico',
    'Nada some da tela sem o dono pedir',
    'Publicar, mexer no banco real e apagar',
  ],
  acesso: [
    'O banco decide o acesso, não a tela: negado por padrão',
    'Só cria conta quem foi convidado',
    'Quem convida escolhe adulto ou filho',
    'Equipe da casa: o gasto volta do banco sem o valor',
    'Olho fechado esconde número, nome, gráfico e mensagem pronta',
    'Tela nova entra no teste de privacidade, que percorre todas',
  ],
  nuncaSemPode: [
    'Publicar na versão que a família usa',
    'Rodar qualquer coisa no banco real',
    'Remover, resumir ou esconder o que a pessoa vê hoje',
    'Comando que destrói trabalho',
    'Instalar biblioteca ou usar serviço pago',
    'Alterar, pular ou apagar teste',
    'Mexer em arquivo fora da tarefa',
  ],
  pronto: [['verificação passou', 'com a saída colada'], ['prints em 1280 e 375', 'com valores à vista e escondidos'], ['inventário, teste e relatório', 'sem isso não é pronto']],
  ramos,
  historia: [
    ['07/11', 'Parcelas vira oficial no banco'],
    ['12/11', 'App novo começa'],
    ['20/11', 'Orientações para programadores, versão 2'],
    ['22/11', 'Fila criada e 758 testes do banco sem falha'],
    ['25/11', 'Início novo: a equipe fala em balão'],
    ['27/11', 'Milhas ou Dinheiro no ar'],
    [ramos.publicado.ultima, 'Última mudança no ramo publicado'],
    [ramos.trabalho.ultima, 'Aba Viagens no ramo de trabalho'],
  ],
  fila: { data: dataFila, trechos },
  // Processos, etapa por etapa. Cada passo é [texto, tipo]; tipo: '' balão, 'trava' condição, 'pode' espera o dono, 'fim' chegada.
  // Entre 2 passos vai 1 verbo. Fontes: codigo/LEIA-ME.md, docs/FILA.md, CLAUDE.md, ORIENTACOES e o histórico de commits.
  processos: {
    uso: [
      { nome: 'Entrar pela 1ª vez', passos: [['Alguém do casal convida e escolhe: adulto ou filho'], ['Código de 6 números chega no e-mail'], ['Primeiro uso: informa a renda e depois os limites'], ['Início, com o resumo de hoje', 'fim']], verbos: ['manda', 'abre o', 'leva ao'] },
      { nome: 'Chamar quem ajuda na casa', passos: [['Casal toca em "Gerar código" na aba Casa'], ['App mostra 1 link e 1 código de 4 números'], ['WhatsApp abre com a mensagem pronta: o app nunca envia sozinho'], ['A pessoa abre o link e digita o código', 'trava'], ['Vê só a aba Casa, sem nenhum valor', 'fim']], verbos: ['gera', 'abre o', 'recebe', 'entra e'] },
      { nome: 'Anotar um gasto', passos: [['Abre o Anotar pela tela ou pelo atalho do ícone'], ['Digita o gasto ou tira foto do cupom, que a IA lê'], ['1 toque grava 1 vez só, mesmo tocando 2 vezes', 'trava'], ['Sem internet, fica no celular e é reenviado depois'], ['Aparece em Gastos e entradas, com Desfazer', 'fim']], verbos: ['escolhe', 'salva', 'se cair', 'entra em'] },
      { nome: 'Colar o extrato do banco', passos: [['Copia o extrato no app do banco'], ['Cola no Anotar: texto, CSV ou OFX'], ['App sugere o limite de cada gasto'], ['Gasto repetido não é salvo de novo', 'trava'], ['Mês atualizado em Gastos e entradas', 'fim']], verbos: ['cola', 'lê e', 'confere', 'fecha em'] },
      { nome: 'O dia do Escritório', passos: [['O banco monta o dia de cada funcionário'], ['Cada um confere o dado da sua aba'], ['Avisa em balão de fala no Início, com a marca "Novo"'], ['A família responde pelo próprio balão'], ['Às 19h, aviso no celular, sem valor e sem nome', 'fim']], verbos: ['entrega', 'se achar', 'espera', 'e ainda'] },
      { nome: 'A feira da semana', passos: [['Registra a feira feita na aba Casa'], ['Anexa a nota, ou marca "sem nota"'], ['Conta o estoque: o que acabou e o que tem pouco'], ['Ajudante da Feira confere: feita, com nota e estoque contado', 'fim']], verbos: ['pede a', 'depois', 'fecha com'] },
      { nome: 'Aluguel que atrasa', passos: [['Imóvel alugado tem um caderno em Guardado'], ['Marca "chegou", mês a mês'], ['Passou do dia combinado: fica atrasado', 'trava'], ['"Não me pagou": providência e quem cuida'], ['Plano e Início param de contar com ele até voltar', 'fim']], verbos: ['abre e', 'se não', 'registra', 'e então'] },
    ],
    time: [
      { nome: 'Pegar trabalho da fila', passos: [['Abre a fila, em docs/FILA.md'], ['Pega o primeiro item livre, de cima para baixo'], ['Item que espera o dono: pula e anota a pergunta', 'trava'], ['Termina com a verificação passando e 1 commit enviado'], ['Move o item para "Feito", com a data', 'fim']], verbos: ['escolhe', 'mas', 'faz e', 'por fim'] },
      { nome: 'Mudança grande', passos: [['Mais de 3 arquivos, ou tela, banco, login ou privacidade', 'trava'], ['Plano de 5 linhas, com os arquivos'], ['Resposta do dono', 'pode'], ['Programa no ramo de trabalho, por trecho'], ['1 commit por etapa que passa na verificação', 'fim']], verbos: ['pede', 'espera', 'libera', 'salva em'] },
      { nome: 'Redesenhar uma tela', passos: [['Inventário numerado de tudo o que a tela faz hoje'], ['Nova aparência, mesmas funções'], ['Conferência item a item: mantido, movido ou removido'], ['Algo precisa sair? Só com autorização do dono', 'pode'], ['Números do inventário batem', 'fim']], verbos: ['depois', 'confere', 'se faltar', 'e fecha'] },
      { nome: 'Dizer que está pronto', passos: [['Verificação: tipos, padrão, formatação e testes'], ['Prints em 1280 e 375, com valores à vista e escondidos'], ['Revisão de quem só viu o código e o pedido'], ['Relatório de entrega, com 14 itens'], ['Prévia para o dono olhar', 'fim']], verbos: ['mais', 'mais', 'vira', 'e gera'] },
      { nome: 'Publicar para a família', passos: [['Dono olha a prévia'], ['"Sim" vale como "pode" para aquela versão, e só ela', 'pode'], ['Vai para o ramo fase-final'], ['Site no ar atualiza'], ['Família abre o app no iPhone', 'fim']], verbos: ['aprova', 'libera', 'publica', 'chega a'] },
      { nome: 'Mudar o banco', passos: [['Rascunho da mudança, com o desfazer junto'], ['Teste fora do banco real: pode rodar 2 vezes sem estragar'], ['"Pode" do dono', 'pode'], ['Quem aplica no banco real é o dono'], ['Cópia da mudança guardada em banco/migracoes', 'fim']], verbos: ['testa', 'espera', 'libera', 'guarda'] },
      { nome: 'Teste que falha', passos: [['Um teste falhou na verificação'], ['Corrige o código, nunca o teste'], ['Mexer no teste? Só com o "pode" do dono', 'pode'], ['Função que o dono pediu de volta ganha um teste-trava'], ['A dívida de avisos só pode cair', 'fim']], verbos: ['manda', 'e se', 'e ainda', 'e sempre'] },
    ],
  },
  emAberto: {
    funciona: [
      `uso real: em ${dataFila ? dataFila.slice(0, 5) : '22/11'} o banco estava sem dados da família`,
      `2 ramos separados: ${ramos.trabalho.soNele} mudanças num, ${ramos.publicado.soNele} no outro`,
      'painéis da Andreza e da Feira ainda fora do banco',
    ],
    abas: [
      'Viagens é a única aba sem funcionário',
      'Gerente da Usina espera os dados entrarem no banco',
      'Ajudante dos Imóveis ainda diz "ainda sem dado" na sala',
    ],
    tempo: [
      `fila sem atualização desde ${dataFila ? dataFila.slice(0, 5) : '22/11'}`,
      'quando Viagens chega à versão da família',
      'rotinas do mês ainda leem o painel antigo',
    ],
  },
};
if (abas.length !== 13) throw new Error('esperava 13 abas, achei ' + abas.length);
if (funcionarios.length !== 19) throw new Error('esperava 19 funcionários, achei ' + funcionarios.length);
fs.writeFileSync(path.join(__dirname, 'dados-mapa.json'), JSON.stringify(D, null, 1) + '\n');
console.log(`ok: ${abas.length} abas, ${funcionarios.length} funcionários (${D.escritorio.doBanco} do banco) em ${salas.length} salas, ${tabelas.size} tabelas, ${testes} arquivos de teste, fila de ${dataFila} com ${trechos.map(t => t.itens.length).join('+')} itens`);
console.log('ramos:', JSON.stringify(ramos));
console.log('espera o dono:', trechos.flatMap(t => t.itens.filter(i => i.esperaDono).map(i => t.nome + ' ' + i.n)).join(', '));
console.log('sem funcionário:', abas.filter(a => !funcionarios.some(f => f.aba === a.id)).map(a => a.nome).join(', '));

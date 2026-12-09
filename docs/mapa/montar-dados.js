// Junta os fatos do mapa da Central num arquivo só: dados-mapa.json.
// O que dá para contar sai direto do código (abas, papéis, funcionários, tabelas, testes, fila).
// O que é texto vem dos documentos do repositório, com a fonte ao lado.
// Uso: node docs/mapa/montar-dados.js [ramo]   (padrão: origin/claude/religar-escritorio)
// Só lê o repositório. Não abre banco, não lê dado da família.
const fs = require('fs');
const path = require('path');
const ESCRITOS = require('./fatos-escritos.js');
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
    frase: 'App de dinheiro e de casa da família, que instala no iPhone pela web. A família anota, o banco de dados guarda e 19 funcionários de desenho avisam. Este mapa mostra a versão de trabalho: no iPhone da família ainda falta a aba Viagens.',
    porque: [
      'Painéis de dinheiro da família, com os dados guardados num banco só',
      'Regra de ouro: 1 lugar para cada coisa. Telas no repositório, dados no banco',
      'O dono não programa: decide o produto e confere por prova',
    ],
    fontes: ['README.md', 'CLAUDE.md', 'codigo/LEIA-ME.md', 'codigo/docs/ORIENTACOES-PARA-PROGRAMADORES.md', 'docs/FILA.md'],
  },
  papeis: [
    { id: 'casal', nome: 'Casal', resumo: 'tudo da família', entra: 'código de 6 números que chega por e-mail' },
    { id: 'filhos', nome: 'Filhos', resumo: 'o deles, sem valor da casa', entra: 'código de 6 números que chega por e-mail' },
    { id: 'equipe', nome: 'Assessor da Casa', resumo: 'ajuda na casa; não vê dinheiro', entra: 'link e código de 4 números que o casal gera na aba Casa' },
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
    ['Trabalho', 'versão onde o time programa e salva'],
    ['Verificação', '4 conferências automáticas'],
    ['Prévia', 'link para olhar no celular'],
    ['O "pode" do dono', ''],
    ['Família', 'versão que a família usa: o ramo fase-final'],
    ['No iPhone', 'app que instala pela web'],
  ],
  regras: [
    'Quem ajuda na casa nunca vê dinheiro',
    'O olho fechado esconde tudo: número, nome e gráfico',
    'Nada some da tela sem o dono pedir',
    'Publicar, mexer no banco real e apagar',
  ],
  acesso: [
    'O banco de dados libera cada aba. Sem isso, não abre',
    'Quem cria a família vira casal; os outros entram por convite',
    'Quem convida escolhe adulto ou filho',
    'Assessor da Casa nem digita valor: anota o que comprou e a foto da nota',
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
  pronto: [['verificação passou', 'com a saída colada'], ['prints de computador e de celular', 'com valores à vista e escondidos'], ['se salva algo', 'conferido também sem internet'], ['inventário, teste e relatório', 'sem isso não é pronto']],
  ramos,
  historia: [
    ['07/11', 'Parcelas vira oficial no banco'],
    ['12/11', 'App novo começa'],
    ['20/11', 'Orientações para programadores, versão 2'],
    ['22/11', 'Fila criada e 758 testes do banco sem falha'],
    ['25/11', 'Início novo: a equipe fala em balão'],
    ['27/11', 'Milhas ou Dinheiro no ar'],
    [ramos.publicado.ultima, 'Última mudança no ramo publicado'],
    [git('log', '-1', '--format=%ad', '--date=format:%d/%m', '--grep=^Aba Viagens', RAMO).trim(), 'Aba Viagens no ramo de trabalho'],
  ],
  fila: { data: dataFila, trechos },
  processos: ESCRITOS.processos,
  rotinas: ESCRITOS.rotinas,
  aindaForaDoMapa: ESCRITOS.aindaForaDoMapa,
  notasPapeis: ESCRITOS.notasPapeis,
  programar: ESCRITOS.programar,
  emAberto: {
    funciona: [
      `uso real: em ${dataFila ? dataFila.slice(0, 5) : '22/11'} o banco estava sem dados da família`,
      `2 ramos separados: ${ramos.trabalho.soNele} mudanças num, ${ramos.publicado.soNele} no outro`,
      'painéis da Andreza e da Feira ainda fora do banco',
    ],
    abas: [
      'Viagens é a única aba sem funcionário',
      'Usina e Imóveis: funcionários ainda sem dado na sala',
    ],
    tempo: [
      `fila sem atualização desde ${dataFila ? dataFila.slice(0, 5) : '22/11'}`,
      'quando Viagens chega à versão da família',
      'rotinas do mês ainda leem a versão arquivada do Parcelas',
    ],
  },
};
D.emAberto.todos = [...D.emAberto.funciona, ...D.emAberto.abas, ...D.emAberto.tempo, ...D.aindaForaDoMapa];
if (abas.length !== 13) throw new Error('esperava 13 abas, achei ' + abas.length);
if (funcionarios.length !== 19) throw new Error('esperava 19 funcionários, achei ' + funcionarios.length);
fs.writeFileSync(path.join(__dirname, 'dados-mapa.json'), JSON.stringify(D, null, 1) + '\n');
console.log(`ok: ${abas.length} abas, ${funcionarios.length} funcionários (${D.escritorio.doBanco} do banco) em ${salas.length} salas, ${tabelas.size} tabelas, ${testes} arquivos de teste, fila de ${dataFila} com ${trechos.map(t => t.itens.length).join('+')} itens`);
console.log('ramos:', JSON.stringify(ramos));
console.log('espera o dono:', trechos.flatMap(t => t.itens.filter(i => i.esperaDono).map(i => t.nome + ' ' + i.n)).join(', '));
console.log('sem funcionário:', abas.filter(a => !funcionarios.some(f => f.aba === a.id)).map(a => a.nome).join(', '));

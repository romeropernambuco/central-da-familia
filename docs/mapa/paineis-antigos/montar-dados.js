// Junta os fatos do mapa dos 2 painéis antigos num arquivo só: dados-mapa.json.
// O que dá para contar sai do código do ramo main (blocos, coleções, papéis, programas, datas).
// O que é texto vem de fatos-escritos.js. Só lê o repositório com git show: não troca de ramo e não abre banco.
// Uso: node montar-dados.js [repositório] [ramo]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const E = require('./fatos-escritos.js');
const REPO = process.argv[2] || '/home/user/central-da-familia';
const RAMO = process.argv[3] || 'main';
const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const ler = arq => git('show', `${RAMO}:${arq}`);
const confere = (nome, achado, esperado) => { if (achado !== esperado) throw new Error(`a contagem mudou: ${nome} era ${esperado}, agora é ${achado}. Reveja fatos-escritos.js`); };
const txt = s => s.replace(/<[^>]+>/g, '').trim();

const P = ler('parcelas/index.html'), M = ler('milhas/index.html'), R = ler('README.md');
const sql = git('ls-tree', '-r', '--name-only', RAMO).split('\n').filter(f => /^banco\/rascunhos\/.*\.sql$/.test(f));

// ---------- blocos (cada <section class="card"> é 1 bloco da tela)
const titulos = h => [...h.matchAll(/<section class="card"[^>]*aria-labelledby="(\w+)"/g)].map(m => {
  const t = h.match(new RegExp(`id="${m[1]}"[^>]*>([\\s\\S]*?)</(?:h2|p)>`));
  return txt(t[1]).replace(/ em este mês$/, '');
});
const bP = titulos(P), bM = titulos(M);
const janelasP = [/id="nvTitulo">Entrar</.test(P) && 'Entrar', /"Lançar compra"/.test(P) && 'Lançar compra'].filter(Boolean);
const entrarM = /id="ctBtn"[^>]*>Entrar</.test(M);
confere('blocos do Parcelas', bP.length, 8);
confere('janelas do Parcelas', janelasP.length, 2);
confere('blocos do Milhas', bM.length, 3);
confere('formulário de entrar no Milhas', entrarM, true);
// os blocos escritos à mão têm de existir no código
for (const b of E.blocos) {
  const lista = b.painel === 'parcelas' ? [...bP, ...janelasP] : [...bM, 'Entrar'];
  if (!lista.includes(b.nome)) throw new Error('bloco que não existe no código: ' + b.nome);
}
confere('blocos escritos', E.blocos.length, bP.length + janelasP.length + bM.length + 1);

// ---------- coleções que cada painel grava na tabela docs
const colP = [...new Set([...[...P.matchAll(/\["compras","cartoes","espera","faturas"\]/g)].flatMap(() => ['compras', 'cartoes', 'espera', 'faturas']), ...[...P.matchAll(/db\.doc\("(\w+)\//g)].map(m => m[1]), ...[...P.matchAll(/write\("(\w+)"/g)].map(m => m[1])])];
const colM = [...new Set([...M.matchAll(/colecao:"(\w+)"/g)].map(m => m[1]))];
confere('coleções do Parcelas', colP.length, 6);
confere('coleções do Milhas', colM.length, 1);
const tabelas = (R.match(/Tabelas que existem hoje: (.+)\./) || [, ''])[1].split(',').map(s => s.trim().replace(/`/g, '')).filter(Boolean);
confere('tabelas no manual', tabelas.length, 6);

// ---------- outras contagens
const programas = [...M.match(/var PROGS=\[(.+?)\];/)[1].matchAll(/id:"(\w+)"/g)].length;
const tipos = [...P.matchAll(/data-k="(parc|avulso|assin)">/g)].length;
const acoes = new Set([...P.matchAll(/data-act="(sel|ant|canc|est|edit|del)"/g)].map(m => m[1])).size;
const papeisBanco = [...ler(sql.find(f => !/desfazer/.test(f))).matchAll(/when '(\w+)' then/g)].length;
confere('programas de milhas', programas, 4);
confere('tipos de lançamento', tipos, 3);
confere('ações de uma compra', acoes, 6);
confere('papéis na regra do banco', papeisBanco, 3);
confere('rascunhos de banco', sql.length, 2);

// ---------- o caminho até aqui: 1 passo por commit do ramo, do mais antigo ao mais novo
const curto = {
  'Initial commit': 'Repositório criado',
  'Parcelas da Família ligado ao Supabase': 'Parcelas ligado ao banco',
  'Manual da Central: endereços, regras e acessos': 'Manual: endereços, regras e acessos',
  'Regra contra duplicar dados e painéis': 'Regra contra duplicar',
  'Rascunho da mudança no banco para Andreza abrir a aba de milhas': 'Rascunho de banco: Andreza abre Milhas',
  'Aba nova: Milhas ou dinheiro': 'Aba nova: Milhas ou Dinheiro',
  'Milhas ou dinheiro: milheiro igual em todos os celulares de quem entrou na Central': 'Milheiro igual em todos os celulares',
  'Manual: Andreza já tem conta na Central': 'Andreza já tem conta',
  'Milhas: dá para entrar na Central pela própria aba': 'Milhas: entrar pela própria aba',
};
const historia = git('log', RAMO, '--no-merges', '--reverse', '--format=%ad\t%s', '--date=format:%d/%m').trim().split('\n').map(l => {
  const [data, msg] = l.split('\t');
  if (!curto[msg]) throw new Error('commit novo no ramo, sem versão curta: ' + msg);
  return [data, curto[msg], msg];
});
const ultimo = git('log', RAMO, '-1', '--format=%ad', '--date=format:%d/%m/%Y').trim();

const nProc = E.processos.reduce((s, p) => s + p.lista.length, 0);
const nEtapas = E.processos.reduce((s, p) => s + p.lista.reduce((t, q) => t + q.passos.length, 0), 0);
const D = {
  geradoEm: new Date().toISOString().slice(0, 10),
  fonte: { ramo: RAMO, arquivos: ['README.md', 'parcelas/index.html', 'milhas/index.html', ...sql], ultimoCommit: ultimo },
  sistema: { nome: '2 painéis antigos', frase: 'Os 2 painéis que vieram antes do app: Parcelas da Família e Milhas ou Dinheiro. Cada um é 1 arquivo só, que grava na mesma tabela do banco.' , porque: E.porque },
  numeros: { paineis: 2, blocos: E.blocos.length, blocosParcelas: bP.length, janelasParcelas: janelasP.length, blocosMilhas: bM.length, colecoes: colP.length + colM.length, colecoesParcelas: colP, colecoesMilhas: colM, tabelas: tabelas.length, programas, tiposDeLancamento: tipos, acoesPorCompra: acoes, papeisNoBanco: papeisBanco, rascunhosDeBanco: sql.length, processos: nProc, etapas: nEtapas, commits: historia.length },
  blocosNoCodigo: { parcelas: bP, janelasParcelas: janelasP, milhas: bM },
  papeis: E.papeis, blocos: E.blocos, acesso: E.acesso,
  historia, rodaSozinho: E.rodaSozinho, fila: { data: ultimo, itens: E.fila }, combinado: E.combinado,
  processos: E.processos, emAberto: E.emAberto, aindaForaDoMapa: E.aindaForaDoMapa,
};
const out = JSON.stringify(D, null, 1);
// trava de privacidade: nada de valor em reais, e-mail, endereço do banco ou chave
for (const [nome, re] of [['valor em reais', /R\$\s?\d/], ['e-mail', /[\w.]+@[\w.]+\.\w+/], ['endereço do banco', /supabase\.co|eyJ[\w-]{10,}/], ['travessão', /—|–/]]) if (re.test(out)) throw new Error('dado que não pode entrar no mapa: ' + nome);
fs.writeFileSync(path.join(__dirname, 'dados-mapa.json'), out);
console.log('ok', JSON.stringify(D.numeros));

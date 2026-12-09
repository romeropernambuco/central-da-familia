// Gera mapa-central.html: o mapa da Central da Família em 3 folhas A4 deitadas.
// Folha 1: como funciona (conexões). Folha 2: quem abre cada aba (metrô dos papéis). Folha 3: a Central no tempo (metrô da fila).
// Folhas 4 e 5: os processos, etapa por etapa, em balões ligados por verbo (de quem usa e do time).
// Os fatos vêm de dados-mapa.json (node montar-dados.js). Aqui só ficam posição, forma e o verbo de cada seta.
// Uso: node docs/mapa/gerar.js
const fs = require('fs');
const path = require('path');
const { folha, TINTA, PAPEL, CARTAO, VERM } = require('./desenho.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-mapa.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const r1 = n => Math.round(n * 10) / 10;
const CINZA = '#77736b';
const NP = D.processos.length;
// Os 2 painéis antigos têm mapa próprio (pasta paineis-antigos/). As folhas dele entram no fim deste, sem a capa.
const PAINEIS = (() => {
  const arq = path.join(__dirname, 'paineis-antigos', 'mapa-paineis.html');
  if (!fs.existsSync(arq)) return { folhas: [], css: '' };
  const h = fs.readFileSync(arq, 'utf8');
  return { folhas: (h.match(/<section[\s\S]*?<\/section>/g) || []).slice(1), css: (h.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '' };
})();
// A ordem das folhas: primeiro o que serve a quem usa, depois a quem programa, por fim os painéis antigos.
const ORDEM = [
  { id: 'funciona', bloco: 'usa', nome: 'Como funciona', pergunta: 'Quem entra, o que tem e onde o dado mora?', verbo: 'explicada em', mostrar: 1 },
  { id: 'abre', bloco: 'usa', nome: 'Quem abre o quê', pergunta: 'O que cada pessoa vê, e quem cuida de cada aba?', verbo: 'separada em', mostrar: 1 },
  ...D.processos.slice(0, -1).map((p, k) => ({ id: 'proc' + k, bloco: 'usa', nome: 'Processos: ' + p.curto.toLowerCase(), pergunta: 'Etapa por etapa: ' + p.lista.slice(0, 3).map(q => q.nome.toLowerCase().replace(/"/g, '')).join(', ') + ' e mais ' + (p.lista.length - 3), verbo: 'contada em', mostrar: k === 2 ? 1 : 0 })),
  { id: 'relogio', bloco: 'usa', nome: 'O relógio da Central', pergunta: 'O que roda sozinho, e a que horas?', verbo: 'marcada em' },
  { id: 'fila', bloco: 'programa', nome: 'A fila e as regras', pergunta: 'Por onde começo, o que vem e o que espera o dono?', verbo: 'ordenada em' },
  { id: 'proc' + (NP - 1), bloco: 'programa', nome: 'Processos do time', pergunta: 'Como uma mudança é feita sem estragar o que existe?', verbo: 'ensinada em', mostrar: 1 },
];
ORDEM.forEach((o, i) => { o.n = i + 2; });
const NUM = Object.fromEntries(ORDEM.map(o => [o.id, o.n]));
const TOTAL = 1 + ORDEM.length + PAINEIS.folhas.length;
const QUEM = { casal: 'Casal', familia: 'Família', equipe: 'Assessor', app: 'App', banco: 'Banco de dados', esc: 'Escritório', time: 'Time', dono: 'Dono' };

/* ============================================================ FOLHA 1: COMO FUNCIONA */
function folha1() {
  const F = folha(1);
  const N = NUM.funciona;
  const E0 = 84, E1 = 1092; // margem dos nós; à esquerda sobra o corredor do aviso (x = 68)
  F.txt('sobre', E0, 20, `Folha ${N} de ${TOTAL}`);
  F.txt('tit', E0, 33, 'Como a Central <em>funciona</em>');
  F.txt('lead', 540, 34, esc(D.sistema.frase), 'width:552px');

  const camadas = [[88, 172, '1 · Quem entra'], [200, 292, '2 · Telas'], [330, 424, '3 · Dados'], [462, 556, '4 · Escritório'], [592, 664, '5 · Publicar'], [696, 758, '6 · Regras']];
  for (const [a, b, t] of camadas) {
    F.svg.push(`<path d="M47 ${a}V${b}" stroke="${TINTA}" stroke-width="1.5"/><path d="M47 ${a}h5M47 ${b}h5" stroke="${TINTA}" stroke-width="1.5"/>`);
    F.html.push(`<div class="lomb" style="left:36px;top:${(a + b) / 2}px">${t}</div>`);
  }
  const pessoa = (x, y, r, nome, n, cheio) => {
    F.svg.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${cheio ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="${cheio ? 0 : 1.5}"/>`);
    F.html.push(`<div class="n pes${cheio ? ' br' : ''}" style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px"><b>${nome}</b><i>${n} abas</i></div>`);
  };
  const nAbas = id => D.abas.filter(a => a.abre.includes(id) && !a.soDono).length;
  const papel = id => D.papeis.find(p => p.id === id);

  // ---------- camada 1: quem entra e por onde
  const y1 = 122;
  pessoa(118, y1, 34, 'Casal', nAbas('casal'), true);
  pessoa(198, y1, 30, 'Filhos', nAbas('filhos'));
  F.papel(118, 159, esc(papel('casal').resumo));
  F.papel(204, 159, esc(papel('filhos').resumo), 'e');
  F.seta([[228, y1], [296, y1]], 'entram com', { ly: y1 - 9 });
  F.svg.push(`<path d="M152 ${y1}H168" stroke="${TINTA}" stroke-width="1.4"/>`);
  F.no({ x: 296, y: 92, w: 140, h: 60, t: `<b class="t">Código de 6 números</b>que chega por e-mail` });
  F.seta([[436, y1], [500, y1]], 'passa por', { ly: y1 - 9 });
  F.no({ forma: 'trava', x: 500, y: 88, w: 190, h: 68, sw: 2.2, pad: '4px 22px', t: `<b class="f">O banco de dados libera cada aba</b>sem isso, não abre` });
  F.seta([[754, y1], [690, y1]], 'passa por', { ly: y1 - 9 });
  F.no({ x: 754, y: 92, w: 160, h: 60, t: `<b class="t">Link + código de 4 números</b>que o casal gera na aba Casa` });
  pessoa(1012, y1, 34, 'Assessor<br>da Casa', nAbas('equipe'));
  F.seta([[978, y1], [914, y1]], 'entra com', { ly: y1 - 9 });
  F.papel(1012, 159, esc(papel('equipe').resumo));

  // ---------- camada 2: as telas, em 4 grupos
  const G = [['Dia a dia', E0, 320], ['Patrimônio', 426, 180], ['Equipe', 628, 180], ['Conta', 830, 262]];
  const extra = { 'Dia a dia': 'onde se anota o gasto: digitado, por foto do cupom ou colando o extrato', Patrimônio: 'aplicações, imóveis e o plano de 2029', Equipe: 'a sala em 3D, as tarefas e os lembretes', Conta: 'convites, olho fechado e avisos no celular' };
  const yB = 184;
  const cx = {};
  for (const [g, x, w] of G) {
    const as = D.abas.filter(a => a.grupo === g);
    cx[g] = x + w / 2;
    F.no({ forma: 'passo', x, y: 200, w, h: 92, pad: '4px 12px', t: `<b class="t">${g} · ${as.length} ${as.length > 1 ? 'abas' : 'aba'}</b><span class="f">${as.map(a => `<span class="nb">${esc(a.nome)}</span>`).join(' · ')}</span><span style="margin-top:3px">${extra[g]}</span>` });
  }
  F.seta([[595, 156], [595, yB]], 'libera', { ly: 170, semPonta: true });
  F.svg.push(`<path d="M${cx['Dia a dia']} ${yB}H${cx.Conta}" stroke="${TINTA}" stroke-width="1.4" fill="none"/>`);
  for (const [g] of G) F.seta([[cx[g], yB], [cx[g], 200]], '');
  F.ponto(595, yB);

  // ---------- camada 3: onde o dado mora
  const d = D.dados;
  F.no({ x: E0, y: 330, w: 190, h: 94, t: `<b class="t">No celular, sem internet</b>${esc(d.semInternet)}` });
  F.no({ x: 336, y: 330, w: 290, h: 94, fill: TINTA, cls: 'br', t: `<i class="k">1 banco de dados</i><span class="lin">(o serviço se chama ${d.banco})</span><span class="lin">área do app: ${d.tabelasDoApp} tabelas</span><span class="lin">área dos painéis antigos: tabela docs</span>` });
  F.no({ x: 690, y: 330, w: 216, h: 94, t: `<b class="t">${d.funcoesServidor.length} funções no servidor</b>${esc(d.funcoesTexto)}` });
  F.no({ forma: 'passo', x: 946, y: 342, w: 146, h: 70, t: `<b class="t">2 painéis antigos</b>${esc(d.paineisAntigos)}` });
  F.seta([[179, 292], [179, 330]], 'anota', { ly: 311 });
  F.seta([[274, 377], [336, 377]], 'reenvia', { ly: 368 });
  F.seta([[370, 292], [370, 330]], 'grava', { ly: 311 });
  F.seta([[516, 292], [516, 330]], 'grava', { ly: 311 });
  F.seta([[626, 377], [690, 377]], 'roda', { ly: 368 });
  F.seta([[1019, 342], [1019, 311], [590, 311], [590, 330]], 'gravam na tabela docs', { lx: 800, ly: 311 });

  // ---------- camada 4: o Escritório
  const e = D.escritorio;
  F.no({ x: E0, y: 462, w: 180, h: 94, fill: TINTA, cls: 'br', t: `<i class="k">Escritório</i>${e.total} funcionários em ${e.salas.length} salas, sempre os ${e.total} à vista` });
  F.seta([[420, 424], [420, 443], [174, 443], [174, 462]], `avisa ${e.doBanco} dos ${e.total}; o app calcula os outros ${e.total - e.doBanco}`, { lx: 297, ly: 443 });
  const xs = i => 316 + i * 113;
  F.seta([[264, 509], [316, 509]], 'tem', { ly: 500 });
  e.salas.forEach((s, i) => {
    if (i) F.svg.push(`<path d="M${xs(i) - 15} 509h15" stroke="${TINTA}" stroke-width="1.4"/>`);
    F.no({ x: xs(i), y: 462, w: 98, h: 94, pad: '3px 4px', t: `<b class="t">${s.nome} · ${s.quem.length}</b><span class="cd">${s.quem.map(esc).join('<br>')}</span>` });
  });
  // o aviso volta para o Início pelo corredor da esquerda
  F.seta([[E0, 509], [68, 509], [68, 246], [E0, 246]], 'avisa no Início', { lx: 73, ly: 311, al: 'e' });

  // ---------- camada 5: como uma mudança chega à família
  const xp = i => E0 + i * 178, yp = 628;
  const verbos = ['passa por', 'gera', 'espera', 'publica em', 'abre no'];
  D.publicar.forEach(([t, sub], i) => {
    const x = xp(i);
    if (i === 0 || i === 4) F.data({ x, y: 594, w: 118, h: 68, faixa: t, t: esc(sub) });
    else if (i === 1) F.no({ forma: 'trava', x, y: 594, w: 118, h: 68, pad: '2px 16px', t: `<b class="t">${t}</b>${esc(sub)}` });
    else if (i === 3) F.no({ forma: 'trava', x, y: 594, w: 118, h: 68, fill: VERM, stroke: VERM, cls: 'br', t: `<i class="k m">${esc(t).replace(' do dono', '')}</i>do dono` });
    else if (i === 5) F.no({ forma: 'passo', x, y: 594, w: 118, h: 68, fill: TINTA, cls: 'br', t: `<b class="t">${t}</b>${esc(sub)}` });
    else F.no({ forma: 'passo', x, y: 594, w: 118, h: 68, t: `<b class="t">${t}</b>${esc(sub)}` });
    if (i < 5) F.seta([[x + 118, yp], [x + 178, yp]], verbos[i], { ly: yp - 9 });
  });

  // ---------- camada 6: regras e o que está em aberto
  const R = D.regras;
  [[E0, 166], [264, 166], [444, 132]].forEach(([x, w], i) => F.no({ forma: 'trava', x, y: 696, w, h: 62, pad: '2px 18px', t: `<b class="f">${esc(R[i])}</b>` }));
  F.no({ forma: 'trava', x: 590, y: 696, w: 174, h: 62, pad: '2px 20px', t: `<b class="f">${esc(R[3])}</b><span class="cd">as 7 coisas: folha ${NUM.fila}</span>` });
  
  F.seta([[677, 696], [677, 662]], 'só com', { ly: 680, cor: VERM, cls: 'vm' });
  F.no({ x: 790, y: 696, w: 302, h: 62, fill: 'none', stroke: VERM, dash: '5 4', cls: 'ab', pad: '2px 6px', t: `<b class="t">Ainda em aberto</b><span class="cd">${[D.emAberto.funciona[1], 'os outros pontos em aberto estão na capa, folha 1'].map(esc).join('<br>')}</span>` });
  F.seta([[855, 662], [855, 696]], 'falta juntar as 2 versões', { lx: 861, ly: 680, al: 'e', cor: VERM, cls: 'vm' });

  // ---------- como ler, numa faixa só
  const yl = 770;
  F.txt('sobre cz', E0, yl, 'Como ler');
  const lg = [
    [`<circle cx="11" cy="6" r="6.5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'quem usa'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'tela do app'],
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'peça do sistema'],
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/><rect x="0" y="0" width="22" height="5" fill="${TINTA}"/>`, 'versão do código'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'trava ou regra'],
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="none" stroke="${VERM}" stroke-width="1.4" stroke-dasharray="3 2.5"/>`, 'ainda em aberto'],
    [`<path d="M0 6h20" stroke="${TINTA}" stroke-width="1.4" marker-end="url(#p1)"/>`, 'seta com verbo'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${VERM}" stroke="${VERM}" stroke-width="1.4"/>`, 'vermelho: espera o dono'],
  ];
  let x = 150;
  for (const [g, t] of lg) {
    F.svg.push(`<g transform="translate(${x} ${yl})">${g}</g>`);
    F.txt('leg', x + 28, yl - 1, t);
    x += 28 + t.length * 5.2 + 12;
  }
  return F.fim();
}

/* ============================================================ FOLHA 2: QUEM ABRE CADA ABA */
function folha2() {
  let svg = '', html = '', fundo = '';
  const abas = D.abas, N = abas.length;
  const X0 = 196, X1 = 1076, W = (X1 - X0) / (N - 1);
  const X = c => r1(X0 + c * W);
  const LIN = ['casal', 'filhos', 'equipe'];
  const Y = l => 196 + l * 62;
  const yEsc = 474;

  // grupos no topo (as "etapas")
  const grupos = [...new Set(abas.map(a => a.grupo))];
  grupos.forEach((g, i) => {
    const cs = abas.map((a, c) => (a.grupo === g ? c : -1)).filter(c => c >= 0);
    const a = X(cs[0]) - W / 2, b = X(cs[cs.length - 1]) + W / 2;
    if (i % 2 === 1) fundo += `<rect x="${r1(a)}" y="106" width="${r1(b - a)}" height="494" fill="${CARTAO}" opacity=".6"/>`;
    html += `<div class="et${b - a < 100 ? ' estreita' : ''}" style="left:${r1(a + 3)}px;top:84px;width:${r1(b - a - 6)}px"><b>${i + 1}</b><span><i>${esc(g)}</i>${cs.length} ${cs.length > 1 ? 'abas' : 'aba'}</span></div>`;
  });
  html += `<div class="et lin" style="left:28px;top:84px;width:${r1(X0 - W / 2 - 28 - 3)}px"><span><i>${LIN.length} linhas</i>quem abre</span></div>`;

  // trilhos dos papéis
  const xa = 100, xb = X(N - 1) + 26;
  const trilho = (id, y) => {
    if (id === 'casal') return `<line class="tr" x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${TINTA}" stroke-width="8"/>`;
    if (id === 'filhos') return `<line class="tr" x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${TINTA}" stroke-width="4" stroke-dasharray="13 6"/>`;
    return `<line class="tr" x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${TINTA}" stroke-width="5" stroke-dasharray="0.1 9" stroke-linecap="round"/>`;
  };
  LIN.forEach((id, l) => {
    const p = D.papeis.find(q => q.id === id);
    const n = abas.filter(a => a.abre.includes(id) && !a.soDono).length;
    svg += trilho(id, Y(l));
    html += `<div class="pes" style="left:28px;top:${Y(l) - 13}px"><b>${esc(p.nome.replace(' da Casa', ''))}</b><span>${esc(p.resumo)}<br>${n} paradas</span></div>`;
  });

  // paradas, conexões e nomes das abas
  let nCon = 0, nPar = 0;
  abas.forEach((a, c) => {
    const x = X(c);
    const ls = a.abre.map(id => LIN.indexOf(id));
    const soCasal = ls.length === 1 && !a.soDono;
    if (ls.length > 1) {
      nCon++;
      const la = Math.min(...ls), lb = Math.max(...ls);
      svg += `<rect class="cap" x="${x - 9}" y="${Y(la) - 12}" width="18" height="${Y(lb) - Y(la) + 24}" rx="9" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.2"/>`;
      ls.forEach(l => { nPar++; svg += `<circle cx="${x}" cy="${Y(l)}" r="${l === 0 ? 4.6 : 3.6}" fill="${l === 0 ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="1.8"/>`; });
    } else {
      nPar++;
      svg += `<circle cx="${x}" cy="${Y(0)}" r="6.4" fill="${CARTAO}" stroke="${soCasal ? VERM : TINTA}" stroke-width="${soCasal ? 3 : 2.2}"/>`;
    }
    const nome = esc(a.nome).replace('Gastos e ', 'Gastos e<br>').replace('Meu ', 'Meu<br>').replace('Família e ', 'Família<br>e ').replace('Painel do ', 'Painel<br>do ');
    html += `<div class="lab aba" style="left:${x}px;top:${Y(0) - 20}px;transform:translate(-50%,-100%)"><b>${nome}</b></div>`;
    if (a.soDono) html += `<div class="lab" style="left:${x}px;top:${Y(0) + 13}px;transform:translate(-50%,0)">só o dono<br>do produto</div>`;
    // o que tem na aba
    html += `<div class="lab" style="left:${x}px;top:${Y(2) + 50}px;transform:translate(-50%,0)">${a.tem.map(esc).join('<br>')}</div>`;
    // quem cuida, no Escritório
    const fs_ = D.escritorio.funcionarios.filter(f => f.aba === a.id);
    if (fs_.length) {
      svg += `<circle cx="${x}" cy="${yEsc}" r="9.5" fill="${TINTA}"/><text x="${x}" y="${yEsc + 4.2}" text-anchor="middle" class="nst" style="fill:#fff">${fs_.length}</text>`;
      html += `<div class="lab cuida" style="left:${r1(x - W / 2 + 2)}px;top:${yEsc + 15}px;width:${r1(W - 4)}px">${fs_.map(f => esc(f.nome)).join('<br>')}</div>`;
    } else {
      svg += `<circle cx="${x}" cy="${yEsc}" r="9.5" fill="${PAPEL}" stroke="${VERM}" stroke-width="1.8" stroke-dasharray="3 2.5"/>`;
      html += `<div class="lab verm cuida" style="left:${r1(x - W / 2 + 2)}px;top:${yEsc + 15}px;width:${r1(W - 4)}px">ninguém<br>ainda</div>`;
    }
  });
  // trilho do Escritório (linha dupla), por baixo das paradas
  svg = `<line class="tr" x1="${xa}" x2="${xb}" y1="${yEsc - 2.6}" y2="${yEsc - 2.6}" stroke="${TINTA}" stroke-width="2"/><line class="tr" x1="${xa}" x2="${xb}" y1="${yEsc + 2.6}" y2="${yEsc + 2.6}" stroke="${TINTA}" stroke-width="2"/>` + svg;
  html += `<div class="pes" style="left:28px;top:${Y(2) + 50}px"><b style="background:none;color:${TINTA};border:1.5px solid ${TINTA};line-height:25px">O que tem</b></div>`;
  html += `<div class="pes" style="left:28px;top:${yEsc - 13}px"><b>Escritório</b><span>quem cuida<br>${D.escritorio.total} funcionários</span></div>`;

  // rodapé: como ler, em aberto e as regras de acesso
  const yC = 612;
  const ic = s => `<svg width="30" height="23" viewBox="0 0 34 26">${s}</svg>`;
  const itens = [
    [ic(`<line x1="0" x2="34" y1="13" y2="13" stroke="${TINTA}" stroke-width="3"/><circle cx="17" cy="13" r="5.6" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.2"/>`), '<b>Parada</b>a linha abre a aba; sem parada, passa direto'],
    [ic(`<line x1="0" x2="34" y1="7" y2="7" stroke="${TINTA}" stroke-width="2.5"/><line x1="0" x2="34" y1="19" y2="19" stroke="${TINTA}" stroke-width="2.5"/><rect x="10" y="1" width="14" height="24" rx="7" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2"/><circle cx="17" cy="7" r="3.6" fill="${TINTA}"/><circle cx="17" cy="19" r="3" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.6"/>`), '<b>Conexão</b>2 ou 3 papéis abrem a mesma aba'],
    [ic(`<line x1="0" x2="34" y1="13" y2="13" stroke="${TINTA}" stroke-width="3"/><circle cx="17" cy="13" r="6.4" fill="${CARTAO}" stroke="${VERM}" stroke-width="3"/>`), '<b class="v">Vermelho</b>só o casal abre: é onde está o dinheiro'],
    [ic(`<circle cx="17" cy="13" r="10" fill="${TINTA}"/><text x="17" y="17.5" text-anchor="middle" style="font:700 12px Barlow Condensed,sans-serif;fill:#fff">3</text>`), '<b>Número</b>quantos funcionários cuidam da aba'],
  ];
  html += `<div class="leg curta" style="left:28px;top:${yC}px;width:262px"><h3>Como ler o mapa</h3>${itens.map(([i, t]) => `<p>${i}<span>${t}</span></p>`).join('')}</div>`;
  html += `<div class="caixa repare" style="left:300px;top:${yC}px;width:250px;height:156px"><h3>Repare</h3>${(D.notasPapeis || []).map(s => `<p>${esc(s)}</p>`).join('')}</div>`;
  html += `<div class="final" style="left:560px;top:${yC}px;width:534px;height:156px"><h3><i>Quem decide</i>O acesso mora no banco</h3><div style="columns:2">${D.acesso.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div></div>`;

  const cab = `<header class="cab"><div><h1>Quem abre o quê: <em>cada papel é 1 linha</em></h1></div>
<p><b>${N} abas, ${LIN.length} papéis.</b> Leia de cima para baixo em cada coluna: quem abre a aba, o que tem nela e quem cuida dela no Escritório. Onde as linhas se encontram, mais de 1 papel abre a mesma aba.</p></header>`;
  const rod = `<div class="rod" style="left:28px;top:777px">Folha ${NUM.abre} de ${TOTAL} · ${nPar} paradas, ${nCon} estações de conexão, ${D.escritorio.total} funcionários</div>`;
  return `<section class="mapab f1">${cab}<svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${fundo}${svg}</svg>${html}${rod}</section>`;
}

/* ============================================================ FOLHA 3: A CENTRAL NO TEMPO */
function folha3() {
  let svg = '', html = '';
  const div = (cls, x, y, w, corpo, extra = '') => `<div class="${cls}" style="left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}${extra}">${corpo}</div>`;
  html += `<header class="cab2"><h1>Para quem programa: <em>a fila e as regras</em></h1><p>O que já foi feito, com a data de cada passo, e o que está na fila de trabalho. As datas saem do histórico do repositório; a fila, do arquivo docs/FILA.md.</p></header>`;
  const PG = D.programar || {};
  html += div('porq dia1', 600, 28, 494, `<h3>Primeiro dia de quem programa</h3><div>${(PG.primeiroDia || D.sistema.porque).map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div>`);

  // A. o caminho até aqui
  const yA = 226, H = D.historia, xh = i => 58 + i * 70;
  html += div('fita', 28, 132, 0, 'O caminho até aqui');
  svg += `<line class="tr" x1="34" x2="${xh(H.length - 1)}" y1="${yA}" y2="${yA}" stroke="${TINTA}" stroke-width="8"/><line x1="34" x2="34" y1="${yA - 9}" y2="${yA + 9}" stroke="${TINTA}" stroke-width="3"/>`;
  H.forEach(([data, txt], i) => {
    const x = xh(i), acima = i % 2 === 1, fim = i === H.length - 1;
    svg += `<circle cx="${x}" cy="${yA}" r="10" fill="${fim ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="2.4"/><text x="${x}" y="${yA + 4.2}" text-anchor="middle" class="nst"${fim ? ' style="fill:#fff"' : ''}>${i + 1}</text>`;
    const w = 112;
    const lx = Math.max(28, Math.min(x - w / 2, 594 - w));
    html += div('est', lx, acima ? yA - 16 : yA + 16, w, `<b>${data}</b>${esc(txt)}`, acima ? 'transform:translateY(-100%);' : '');
  });

  // B. a fila, em 4 trechos
  const T = D.fila.trechos;
  const yZ = 352, yZb = 596, yL = 474, S = 38;
  html += div('fita', 28, 301, 0, `A fila em ${T.length} trechos, como estava em ${D.fila.data}: confira o que já foi feito antes de pegar`);
  const total = T.reduce((s, t) => s + t.itens.length, 0);
  const sobra = 1010 - total * S;
  const pads = [44, 44, 44, sobra - 132];
  let x0 = 34;
  const xFim = 1070, yFim = 686;
  svg += `<path class="tr" d="M40 ${yL}L${xFim - 12} ${yL}L${xFim} ${yL + 12}L${xFim} ${yFim - 12}L${xFim - 12} ${yFim}L1050 ${yFim}" fill="none" stroke="${TINTA}" stroke-width="8" stroke-linejoin="round"/>`;
  svg += `<line x1="40" x2="40" y1="${yL - 9}" y2="${yL + 9}" stroke="${TINTA}" stroke-width="3"/>`;
  let zonas = '', nEspera = 0;
  T.forEach((t, k) => {
    const w = pads[k] + t.itens.length * S, a = x0, b = x0 + w;
    zonas += `<rect x="${a + 3}" y="${yZ}" width="${w - 6}" height="${yZb - yZ}" rx="14" fill="${CARTAO}" stroke="#cfc8bb" stroke-width="1.2"/>`;
    t.itens.forEach((it, i) => {
      const x = a + 30 + i * S;
      if (it.esperaDono) {
        nEspera++;
        svg += `<rect x="${x - 5}" y="${yL - 15}" width="10" height="30" rx="3" fill="${VERM}" stroke="${CARTAO}" stroke-width="1.5"/><path d="M${x - 9} ${yL - 8}h18M${x - 9} ${yL}h18M${x - 9} ${yL + 8}h18" stroke="${VERM}" stroke-width="2.4" stroke-linecap="round"/>`;
      } else svg += `<circle cx="${x}" cy="${yL}" r="5.2" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2"/>`;
      html += `<div class="ang${it.esperaDono ? ' v' : ''}" style="left:${x + (it.esperaDono ? 9 : 4)}px;top:${yL - (it.esperaDono ? 18 : 9)}px"><b>${it.n}</b> ${esc(it.nome)}</div>`;
    });
    const esp = t.itens.filter(i => i.esperaDono).length;
    html += div('fase', a + 16, yZb - 82, 0, `<i>Trecho ${k + 1} · ${t.itens.length} itens</i><b>${esc(t.nome)}</b><span>${esc(t.sub)}</span>`);
    if (esp && k < 3) html += div('trava', b - 10, yZb - 66, 136, `<b>${esp} ${esp > 1 ? 'catracas' : 'catraca'}</b>${esp > 1 ? 'esperam o "pode" do dono' : 'só o dono consegue fazer'}`, 'transform:translateX(-100%);');
    x0 = b;
  });
  svg = zonas + svg;

  // C. pronto, em aberto e o combinado
  const yC = 604, hC = 164;
  html += div('caixa regua2', 28, yC, 220, `<h3>Pronto só com prova</h3><div>${D.pronto.map(([a, b], i) => `<span${i === D.pronto.length - 1 ? ' class="v"' : ''}><i>${esc(a)}</i>${esc(b)}</span>`).join('')}</div>`, `height:${hC}px;`);
  html += div('caixa repare', 258, yC, 184, `<h3>Onde o site fica</h3>${(PG.ondeFica || []).map(s => `<p>${esc(s)}</p>`).join('')}`, `height:${hC}px;`);
  html += div('final', 452, yC, 586, `<h3><i>Estação final</i>Nunca sem o "pode": os 7 principais</h3><div>${D.nuncaSemPode.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div>`, `height:${hC}px;`);
  svg += `<circle cx="1050" cy="${yFim}" r="11" fill="${CARTAO}" stroke="${TINTA}" stroke-width="3"/><circle cx="1050" cy="${yFim}" r="4.5" fill="${TINTA}"/>`;
  html += `<div class="rod" style="left:28px;top:774px">Folha ${NUM.fila} de ${TOTAL} · ${total} itens na fila · vermelho: os ${nEspera} que esperam o dono</div>`;
  return `<section class="mapab f2"><svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${svg}</svg>${html}</section>`;
}

/* ============================================================ FOLHA 1: A CAPA, EM MAPA MENTAL */
function capa() {
  const F = folha(0);
  F.txt('sobre', 60, 20, `Folha 1 de ${TOTAL} · comece por aqui`);
  F.txt('tit', 60, 33, 'Central da Família: <em>o mapa do mapa</em>');
  F.txt('lead', 600, 34, 'No centro, o sistema. À esquerda, as folhas para quem usa; à direita, para quem programa. Borda grossa: as 4 folhas para mostrar em 10 minutos.', 'width:492px');
  const cx = 561, cy = 408, r = 78, W = 296, H = 88;
  const nProc = D.processos.reduce((s, p) => s + p.lista.length, 0);
  const nEtapas = D.processos.reduce((s, p) => s + p.lista.reduce((t, q) => t + q.passos.length, 0), 0);
  const esq = ORDEM.filter(o => o.bloco === 'usa');
  const dir = ORDEM.filter(o => o.bloco === 'programa').map(o => ({ ...o }));
  if (PAINEIS.folhas.length) dir.push({ n: `${ORDEM.length + 2} a ${TOTAL}`, nome: 'Anexo: os 2 painéis antigos', pergunta: 'Para quem usa e quem programa: como funcionam o Parcelas e o Milhas?', verbo: 'veio de' });
  const balao = (o, x, y) => F.no({ forma: 'passo', x, y, w: W, h: H, cls: 'capa', sw: o.mostrar ? 3.4 : 1.6, t: `<b class="t">Folha${String(o.n).includes(' ') ? 's' : ''} ${o.n} · ${esc(o.nome)}</b><span class="cd">${esc(o.pergunta)}</span>` });
  // esquerda: quem usa. Cada ramo sai do círculo num ponto próprio e dobra num corredor próprio (o de fora dobra mais perto do centro)
  F.txt('sobre cz', 60, 88, `Para quem usa · ${esq.length} folhas`);
  const yE = 104, pE = (752 - yE - H) / (esq.length - 1), mid = (esq.length - 1) / 2;
  esq.forEach((o, k) => {
    const y = Math.round(yE + k * pE), ny = y + H / 2, ang = (k - mid) * 0.3;
    const ex = cx - r * Math.cos(ang), ey = cy + r * Math.sin(ang), dob = 398 + Math.round(Math.abs(k - mid)) * 12;
    F.seta([[ex, ey], [dob, ey], [dob, ny], [60 + W, ny]], o.verbo, { lx: (dob + 60 + W) / 2 - 2, ly: ny });
    balao(o, 60, y);
  });
  // direita, em cima: quem programa e os painéis antigos
  const xD = 1062 - W;
  F.txt('sobre cz', xD, 88, `Para quem programa · ${dir.length} blocos`);
  dir.forEach((o, k) => {
    const y = yE + k * 104, ny = y + H / 2, ang = -(dir.length - 1 - k) * 0.3 - 0.12;
    const ex = cx + r * Math.cos(ang), ey = cy + r * Math.sin(ang), dob = 690 + k * 12;
    F.seta([[ex, ey], [dob, ey], [dob, ny], [xD, ny]], o.verbo, { lx: (dob + xD) / 2 + 2, ly: ny });
    balao(o, xD, y);
  });
  // direita, embaixo: tudo o que ainda está em aberto, num lugar só
  const yA = yE + dir.length * 104 + 8, hA = 752 - yA;
  const ang = 0.5, ax = cx + r * Math.cos(ang), ay = cy + r * Math.sin(ang);
  F.seta([[ax, ay], [716, ay], [716, yA + hA / 2], [xD, yA + hA / 2]], 'ainda falta', { lx: 716, ly: (ay + yA + hA / 2) / 2, cor: VERM, cls: 'vm' });
  F.no({ x: xD, y: yA, w: W, h: hA, fill: 'none', stroke: VERM, dash: '5 4', cls: 'ab capa', pad: '8px 12px', t: `<b class="t">Ainda em aberto ou fora do mapa</b><span class="cd">${D.emAberto.todos.map(s => '· ' + esc(s)).join('<br>')}</span>` });
  // o centro, com o tamanho em cima e o porquê embaixo
  F.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="none" stroke="${TINTA}" stroke-width="1.4"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${TINTA}"/>`);
  F.html.push(`<div class="n br centro" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px"><i class="k">Central<br>da Família</i>app de dinheiro<br>e de casa</div>`);
  F.seta([[cx, cy - r - 7], [cx, 262]], 'tem', { ly: (cy - r - 7 + 262) / 2 });
  F.no({ x: cx - 100, y: 162, w: 200, h: 100, sw: 1.8, t: `<div class="nums"><p><b>${D.abas.length}</b>abas</p><p><b>${D.papeis.length}</b>papéis</p></div><div class="nums" style="margin-top:6px"><p><b>${nProc}</b>processos</p><p><b>${nEtapas}</b>etapas</p></div>` });
  F.seta([[cx, cy + r + 7], [cx, 548]], 'existe porque', { ly: (cy + r + 7 + 548) / 2 });
  F.no({ x: cx - 112, y: 548, w: 224, h: 150, sw: 1.8, cls: 'capa', pad: '8px 12px', t: `<span class="cd">${D.sistema.porque.map((s, i) => `<b>${i + 1}</b> ${esc(s)}`).join('<br>')}</span>` });
  return F.fim();
}

/* ============================================================ FOLHA 5: O RELÓGIO DA CENTRAL */
function relogio() {
  let svg = '', html = '', fundo = '';
  const R = D.rotinas;
  const XA = 168, XB = 1076;
  const lab = (x, y, t, o = {}) => { html += `<div class="lab${o.a ? ' a-' + o.a : ''}${o.v ? ' verm' : ''}" style="left:${r1(x)}px;top:${y}px;transform:translate(${o.a === 's' ? '0' : o.a === 'e' ? '-100%' : '-50%'},${o.cima ? '-100%' : '0'})">${t}</div>`; };
  const par = (x, y, cor = TINTA) => `<circle cx="${r1(x)}" cy="${y}" r="5.8" fill="${CARTAO}" stroke="${cor}" stroke-width="2.3"/>`;
  const nome = (y, t, sub) => { html += `<div class="pes" style="left:28px;top:${y - 13}px"><b style="width:104px">${t}</b><span style="width:110px">${sub}</span></div>`; };
  const qt = ([q, t]) => `<b>${esc(q)}</b><br>${esc(t)}`;

  // ---------- 1. o dia
  const y1 = 196, XH = h => XA + h * (XB - XA) / 24;
  fundo += `<rect x="${XH(0)}" y="${y1 - 13}" width="${XH(7) - XH(0)}" height="26" fill="#ddd6c9"/><rect x="${XH(22)}" y="${y1 - 13}" width="${XH(24) - XH(22)}" height="26" fill="#ddd6c9"/>`;
  svg += `<line class="tr" x1="${XA}" x2="${XB}" y1="${y1}" y2="${y1}" stroke="${TINTA}" stroke-width="8"/>`;
  for (let h = 0; h <= 24; h += 2) { svg += `<line x1="${r1(XH(h))}" x2="${r1(XH(h))}" y1="${y1 + 7}" y2="${y1 + 12}" stroke="${TINTA}" stroke-width="1.2"/>`; }
  nome(y1, 'O dia', 'das 0h às 24h');
  const pos = { 7: ['c', 1], 17: ['e', 1], 18: ['e', 0], 19: ['s', 1], 20: ['s', 0], 22: ['s', 1] };
  R.dia.forEach(([h, q, t]) => {
    const x = XH(h), [a, cima] = pos[h];
    svg += par(x, y1, h === 19 ? VERM : TINTA);
    html += `<div class="hora${h === 19 ? ' v' : ' f'}" style="left:${r1(x)}px;top:${y1 + 14}px">${h}h</div>`;
    const quebra = t.replace(/, /, ',<br>');
    lab(x + (a === 's' ? -6 : a === 'e' ? 6 : 0), cima ? y1 - 15 : y1 + 30, `<b>${esc(q)}</b><br>${quebra}`, { a: a === 'c' ? '' : a, cima, v: h === 19 });
  });
  lab(XH(3.5), y1 + 30, 'silêncio: só passa o<br>que vence no dia');

  // ---------- 2. a semana
  const y2 = 342, dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], XD = i => XA + i * 104;
  svg += `<line class="tr" x1="${XA}" x2="${XD(6)}" y1="${y2 - 2.6}" y2="${y2 - 2.6}" stroke="${TINTA}" stroke-width="2"/><line class="tr" x1="${XA}" x2="${XD(6)}" y1="${y2 + 2.6}" y2="${y2 + 2.6}" stroke="${TINTA}" stroke-width="2"/>`;
  nome(y2, 'A semana', 'a feira da casa');
  dias.forEach((d, i) => { svg += par(XD(i), y2); html += `<div class="hora f" style="left:${XD(i)}px;top:${y2 + 12}px">${d}</div>`; });
  lab(XD(0) - 6, y2 - 14, `<b>${esc(R.semana.feira[0])}</b><br>${esc(R.semana.feira[1]).replace(': ', ':<br>')}`, { a: 's', cima: 1 });
  lab(XD(3.5), y2 + 30, esc(R.semana.faixa));
  lab(XD(6) + 6, y2 - 14, `<b>${esc(R.semana.fim[0])}</b><br>${esc(R.semana.fim[1])}`, { a: 'e', cima: 1 });
  // o dia de cada prestador: um trecho à parte, porque o dia é o que a família cadastrou
  const xp = [XD(6) + 122, XB - 36];
  svg += `<line class="tr" x1="${xp[0] - 26}" x2="${XB}" y1="${y2}" y2="${y2}" stroke="${TINTA}" stroke-width="4" stroke-dasharray="12 4 2.5 4"/>`;
  R.semana.prestador.forEach((q, i) => { svg += par(xp[i], y2); lab(xp[i] + (i ? 6 : -6), i ? y2 + 14 : y2 - 14, qt(q), { a: i ? 'e' : 's', cima: !i }); });

  // ---------- 3. o mês
  const y3 = 488, XM = d => XA + (d - 1) * (XB - XA) / 30;
  svg += `<line class="tr" x1="${XA}" x2="${XB}" y1="${y3}" y2="${y3}" stroke="${TINTA}" stroke-width="5" stroke-dasharray="0.1 9" stroke-linecap="round"/>`;
  nome(y3, 'O mês', 'do dia 01 ao 31');
  svg += `<rect x="${XM(1) - 10}" y="${y3 - 10}" width="${r1(XM(15) - XM(1) + 20)}" height="20" rx="10" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.2"/><circle cx="${XM(1)}" cy="${y3}" r="5" fill="${VERM}"/><circle cx="${r1(XM(7))}" cy="${y3}" r="3.6" fill="${TINTA}"/><circle cx="${r1(XM(15))}" cy="${y3}" r="3.6" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.8"/>`;
  [1, 7, 15, 31].forEach(d => { html += `<div class="hora${d === 1 ? ' v' : ' f'}" style="left:${r1(XM(d))}px;top:${y3 + 14}px">dia ${String(d).padStart(2, '0')}</div>`; });
  lab(XM(1) - 10, y3 - 15, `<b>Dia 01, tudo junto</b><br>${R.mes.dia1.map(([q, t]) => `<b>${esc(q)}</b> ${esc(t)}`).join('<br>')}`, { a: 's', cima: 1, v: 0 });
  lab(XM(7), y3 + 30, `<b>${esc(R.mes.faixa[0])}</b><br>${esc(R.mes.faixa[1])}`, { a: 's' });
  [[20, 0], [27, 1]].forEach(([d, i]) => {
    const x = XM(d);
    svg += `<circle cx="${r1(x)}" cy="${y3}" r="9.5" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.3"/>` + par(x, y3);
    lab(x, i ? y3 + 30 : y3 - 15, qt(R.mes.soltos[i]), { cima: !i });
  });

  // ---------- 4. antes de cada prazo
  const y4 = 652, XP = i => XA + 44 + i * 164;
  svg += `<line class="tr" x1="${XA}" x2="${XB}" y1="${y4}" y2="${y4}" stroke="${TINTA}" stroke-width="2.2"/><path d="M${XB - 9} ${y4 - 8}l9 8l-9 8" fill="none" stroke="${TINTA}" stroke-width="2.2"/>`;
  nome(y4, 'O prazo', 'quem avisa antes');
  R.prazo.forEach(([quando, itens], i) => {
    const x = XP(i), dia = quando === 'No dia';
    svg += dia ? `<circle cx="${x}" cy="${y4}" r="9" fill="${VERM}" stroke="${CARTAO}" stroke-width="2"/>` : par(x, y4);
    html += `<div class="hora${dia ? ' v' : ' f'}" style="left:${x}px;top:${y4 + 14}px">${esc(quando)}</div>`;
    html += `<div class="lab pz" style="left:${x - 76}px;top:${y4 - 15}px;width:152px;transform:translateY(-100%)">${itens.map(([q, t]) => `<span><b>${esc(q)}</b> ${esc(t)}</span>`).join('')}</div>`;
  });

  html += `<div class="final" style="left:28px;top:702px;width:1066px;height:62px;padding:8px 16px"><h3 style="font-size:19px;margin-bottom:3px"><i>Sem hora fixa</i>Roda quando acontece</h3><div>${R.semHora.map((s, i) => `<p style="border-top:0;padding:0"><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div></div>`;
  const cab = `<header class="cab"><div><h1>O relógio da Central: <em>o que roda sozinho</em></h1></div>
<p><b>4 linhas, 4 relógios.</b> Cada parada é um aviso ou uma conta que acontece sem ninguém pedir. Em negrito, quem faz. Vermelho: o aviso das 19h, o dia 01 e o dia do prazo.</p></header>`;
  const rod = `<div class="rod" style="left:28px;top:777px">Folha ${NUM.relogio} de ${TOTAL} · horários lidos em codigo/src/lib/escritorio/equipe.ts e docs/FILA.md</div>`;
  return `<section class="mapab f1">${cab}<svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${fundo}${svg}</svg>${html}${rod}</section>`;
}

/* ============================================================ FOLHAS 6 EM DIANTE: OS PROCESSOS, ETAPA POR ETAPA */
function folhaProcessos(n, titulo, lead, lista, rodape) {
  const F = folha(n);
  F.txt('sobre', 60, 20, `Folha ${n} de ${TOTAL}`);
  F.txt('tit', 60, 33, titulo);
  F.txt('lead', 560, 34, lead, 'width:532px');
  const XA = 60, WR = 138, X0 = 222, X1 = 1092, GAP = 62, H = 66;
  const y0 = 92, yFim = rodape ? 612 : 740, passo = (yFim - y0 - H) / (lista.length - 1);
  let nPassos = 0;
  lista.forEach((p, i) => {
    const y = Math.round(y0 + i * passo), cy = y + H / 2, k = p.passos.length;
    const w = (X1 - X0 - (k - 1) * GAP) / k;
    // o nome do processo: bloco preto numerado, de onde a linha parte
    F.no({ x: XA, y, w: WR, h: H, fill: TINTA, cls: 'br proc', pad: '4px 8px 4px 40px', t: `<b class="t">${esc(p.nome)}</b>${k} etapas` });
    F.html.push(`<div class="etn" style="left:${XA + 6}px;top:${y}px;width:30px;height:${H}px">${i + 1}</div>`);
    F.seta([[XA + WR, cy], [X0, cy]], '');
    p.passos.forEach(([txt, tipo, quem], j) => {
      nPassos++;
      const x = Math.round(X0 + j * (w + GAP));
      const t = `<span class="pt">${esc(txt)}</span>`;
      if (tipo === 'pode') F.no({ forma: 'trava', x, y, w, h: H, fill: VERM, stroke: VERM, cls: 'br', pad: '2px 18px', t });
      else if (tipo === 'trava') F.no({ forma: 'trava', x, y, w, h: H, sw: 2, pad: '2px 18px', t });
      else if (tipo === 'fim') F.no({ forma: 'passo', x, y, w, h: H, sw: 2.6, pad: '3px 10px', t: `<span class="pt f">${esc(txt)}</span>` });
      else F.no({ forma: 'passo', x, y, w, h: H, pad: '3px 10px', t });
      const hex = tipo === 'pode' || tipo === 'trava';
      F.html.push(`<div class="pn" style="left:${x + (hex ? 17 : 9)}px;top:${y - 8}px">${j + 1}</div>`);
      if (!QUEM[quem]) throw new Error('etapa sem quem faz: ' + txt);
      F.html.push(`<div class="qm${quem === 'dono' ? ' dn' : quem === 'esc' ? ' es' : ''}" style="left:${Math.round(x + w - (hex ? 17 : 9))}px;top:${y - 8}px">${QUEM[quem]}</div>`);
      if (j < k - 1) F.seta([[x + w, cy], [x + w + GAP, cy]], esc(p.verbos[j]), { ly: cy - 9 });
    });
    if (p.erro) {
      const [et, eq] = p.erro;
      if (!QUEM[eq]) throw new Error('"se der errado" sem quem age: ' + p.nome);
      F.svg.push(`<path d="M${XA + 20} ${y + H}V${y + H + 16}H${X0 - 4}" fill="none" stroke="${VERM}" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#p${n}v)"/>`);
      F.html.push(`<div class="err" style="left:${X0}px;top:${y + H + 7}px"><b>Se der errado</b>${esc(et)}<i>${QUEM[eq]}</i></div>`);
    }
  });
  if (rodape) F.no({ x: 60, y: 650, w: 1032, h: 102, fill: TINTA, cls: 'br geral', pad: '8px 16px', t: `<b class="t">Vale para qualquer processo: ${rodape.length} falhas gerais e o que a pessoa vê</b><div>${rodape.map((r, i) => `<span><i>${i + 1}</i>${esc(r)}</span>`).join('')}</div>` });
  // como ler
  const yl = 770;
  F.txt('sobre cz', 60, yl, 'Como ler');
  const lg = [
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${TINTA}"/>`, 'o processo'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'etapa'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'condição'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${VERM}" stroke="${VERM}" stroke-width="1.4"/>`, 'espera o dono'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.6"/>`, 'onde chega'],
    [`<rect x="0" y="0" width="22" height="12" rx="6" fill="none" stroke="${VERM}" stroke-width="1.3" stroke-dasharray="3 2.5"/>`, 'se der errado'],
    [`<path d="M0 6h20" stroke="${TINTA}" stroke-width="1.4" marker-end="url(#p${n})"/>`, 'seta com verbo'],
    [`<rect x="0" y="0" width="22" height="12" rx="6" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.2"/>`, 'quem faz'],
  ];
  let x = 126;
  for (const [g, t] of lg) {
    F.svg.push(`<g transform="translate(${x} ${yl})">${g}</g>`);
    F.txt('leg', x + 28, yl - 1, t);
    x += 28 + t.length * 5.2 + 10;
  }
  F.txt('leg', 1092, yl - 1, `${lista.length} processos, ${nPassos} etapas`, 'transform:translateX(-100%);font-weight:600');
  return F.fim();
}

/* ============================================================ SAÍDA */
const extra = `
.mc .n .f .nb{white-space:nowrap}
.mc .n .cd{display:block}
.mc .n .pt{font:500 11.5px/13px "Barlow",sans-serif;color:#161513}
.mc .n .pt.f{font-weight:700}
.mc .n.br .pt{color:#fff;font-weight:600}
.mc .n.geral{align-items:flex-start;text-align:left}
.mc .n.geral .t{font-size:13px;margin-bottom:6px;color:#ff8f78}
.mc .n.geral>div{columns:2;column-gap:28px;width:100%}
.mc .n.geral span{display:flex;gap:8px;break-inside:avoid;font:500 12px/16px "Barlow",sans-serif;color:#ece7de}
.mc .n.geral span i{font:400 16px/15px "Bebas Neue",sans-serif;font-style:normal;color:#fff}
.mc .err{display:flex;gap:7px;align-items:baseline;height:17px;padding:0 9px;border:1.3px dashed #e2432a;border-radius:9px;background:#f1ede6;font:500 11.5px/15px "Barlow",sans-serif;color:#161513;white-space:nowrap}
.mc .err b{font:700 10.5px/15px "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#c9301a}
.mc .err i{font:700 10px/15px "Barlow Condensed",sans-serif;font-style:normal;letter-spacing:.07em;text-transform:uppercase;color:#77736b}
.mc .n.capa .cd b{font:400 15px/13px "Bebas Neue",sans-serif;color:#e2432a}
.mc .n.ab.capa .t{color:#c9301a}
.mapab .repare h3{margin-bottom:5px}
.mapab .repare p{font-size:12px;line-height:15px;color:#161513;padding:5px 0;border-top:1px solid #cfc8bb}
.mapab .dia1{padding:7px 14px 5px}
.mapab .dia1 p{font-size:12.5px;line-height:16px;padding:5px 0}
.mapab .regua2>div{gap:4px}
.mapab .regua2 h3{margin-bottom:6px}
.mapab .dia1 p:first-of-type span{color:#3d3b37;font-weight:400}
.mc .qm{transform:translateX(-100%);height:15px;padding:0 6px;border-radius:8px;background:#f1ede6;border:1.2px solid #161513;font:700 10px/13px "Barlow Condensed",sans-serif;letter-spacing:.07em;text-transform:uppercase;white-space:nowrap;color:#161513}
.mc .qm.es{background:#161513;color:#fff}
.mc .qm.dn{border-color:#e2432a;color:#c9301a}
.mc .n.capa{align-items:flex-start;text-align:left;padding:6px 12px}
.mc .n.capa .t{font-size:13.5px;line-height:15px;margin-bottom:4px}
.mc .n.capa .cd{font-size:12px;line-height:14.5px}
.mc .n.centro .k{font-size:27px;line-height:25px}
.mc .nums{display:flex;gap:16px;justify-content:center;white-space:nowrap}
.mc .nums p{margin:0;font:600 11px/12px "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#77736b;text-align:center}
.mc .nums b{display:block;font:400 34px/32px "Bebas Neue",sans-serif;color:#161513}
.mapab .lab.pz{white-space:normal}
.mapab .lab.pz span{display:block}
.mapab .lab.pz span+span{margin-top:3px}
.mapab .hora{font:600 11px/12px "Barlow Condensed",sans-serif;color:#77736b;transform:translateX(-50%);white-space:nowrap}
.mapab .hora.f{color:#161513;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.mapab .hora.v{color:#c9301a;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.mc .n.proc{align-items:flex-start;text-align:left;color:#cfc8bb}
.mc .n.proc .t{font-size:13px;line-height:14px;margin-bottom:3px}
.mc .pn{width:15px;height:15px;border-radius:50%;background:#161513;color:#fff;font:700 10px/15px "Barlow Condensed",sans-serif;text-align:center}
.mc .n.ab .cd{text-align:left;color:#161513;line-height:13px}
.mapab .lab.aba b{font:700 12.5px/13px "Barlow Condensed",sans-serif;letter-spacing:.02em;text-transform:uppercase}
.mapab .lab.cuida{white-space:normal;line-height:12px}
.mapab .lab.cuida br{display:block;content:"";margin-top:3px}
.mapab .pes span{white-space:nowrap}
.mapab .final>div{columns:3;column-gap:16px}
.mapab .proj .nums{gap:22px}
.mapab .leg.curta p{padding:2px 0}

`;
const css = fs.readFileSync(path.join(__dirname, 'estilo-base.css'), 'utf8') + extra;
const out = `<title>Mapa da Central</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&family=Bebas+Neue&display=swap">
<style>${PAINEIS.css}</style>
<style>${css}</style>
${capa()}
${ORDEM.map(o => o.id === 'funciona' ? folha1() : o.id === 'abre' ? folha2() : o.id === 'relogio' ? relogio() : o.id === 'fila' ? folha3() : (p => folhaProcessos(o.n, p.titulo, p.lead, p.lista, p.rodape))(D.processos[+o.id.slice(4)])).join('\n')}
${PAINEIS.folhas.map((f, k) => f.replace(/Folha \d+ de \d+/g, `Folha ${ORDEM.length + 2 + k} de ${TOTAL}`)).join('\n')}
<style>html,body{margin:0;background:#d9d3c7}@media print{html,body{background:#f1ede6}}section{margin:0 auto 10px}@media print{section{margin:0}}</style>
<script>(function(){function a(){var k=Math.min(1,document.documentElement.clientWidth/1122);document.querySelectorAll("section").forEach(function(s){s.style.zoom=window.matchMedia("print").matches?1:k;});}a();window.addEventListener("resize",a);})();</script>
`;
if (/—|–/.test(out)) throw new Error('travessão no texto');
fs.writeFileSync(path.join(__dirname, 'mapa-central.html'), out);
console.log('ok', out.length, 'bytes');

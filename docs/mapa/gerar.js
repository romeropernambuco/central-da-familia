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
const TOTAL = 5;

/* ============================================================ FOLHA 1: COMO FUNCIONA */
function folha1() {
  const F = folha(1);
  const E0 = 84, E1 = 1092; // margem dos nós; à esquerda sobra o corredor do aviso (x = 68)
  F.txt('sobre', E0, 20, `Folha 1 de ${TOTAL}`);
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
  F.no({ x: 296, y: 92, w: 140, h: 60, t: `<b class="t">Código de 6 números</b>que chega por e-mail` });
  F.seta([[436, y1], [500, y1]], 'passa por', { ly: y1 - 9 });
  F.no({ forma: 'trava', x: 500, y: 88, w: 190, h: 68, sw: 2.2, pad: '4px 22px', t: `<b class="f">O banco decide o que cada papel abre</b>negado por padrão` });
  F.seta([[754, y1], [690, y1]], 'passa por', { ly: y1 - 9 });
  F.no({ x: 754, y: 92, w: 160, h: 60, t: `<b class="t">Link + código de 4 números</b>que o casal gera na aba Casa` });
  pessoa(1012, y1, 34, 'Equipe<br>da casa', nAbas('equipe'));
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
  F.no({ x: 336, y: 330, w: 290, h: 94, fill: TINTA, cls: 'br', t: `<i class="k">${d.banco}: 1 banco</i><span class="lin">área do app: ${d.tabelasDoApp} tabelas</span><span class="lin">área dos painéis antigos: tabela docs</span>` });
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
  F.seta([[420, 424], [420, 443], [174, 443], [174, 462]], `manda ${e.doBanco} dos ${e.total}; o app completa ${e.total - e.doBanco}`, { lx: 297, ly: 443 });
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
  F.no({ forma: 'trava', x: 590, y: 696, w: 174, h: 62, pad: '2px 20px', t: `<b class="f">${esc(R[3])}</b>` });
  F.seta([[677, 696], [677, 662]], 'só com', { ly: 680, cor: VERM, cls: 'vm' });
  F.no({ x: 790, y: 696, w: 302, h: 62, fill: 'none', stroke: VERM, dash: '5 4', cls: 'ab', pad: '2px 6px', t: `<b class="t">Ainda em aberto</b><span class="cd">${D.emAberto.funciona.map(esc).join('<br>')}</span>` });
  F.seta([[855, 662], [855, 696]], 'falta juntar os 2 ramos', { lx: 861, ly: 680, al: 'e', cor: VERM, cls: 'vm' });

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
    html += `<div class="pes" style="left:28px;top:${Y(l) - 13}px"><b>${esc(p.nome.replace(' da casa', ''))}</b><span>${esc(p.resumo)}<br>${n} paradas</span></div>`;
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
  html += `<div class="caixa aberto" style="left:300px;top:${yC}px;width:250px;height:156px"><h3>Ainda em aberto</h3>${D.emAberto.abas.map(s => `<p>${esc(s)}</p>`).join('')}</div>`;
  html += `<div class="final" style="left:560px;top:${yC}px;width:534px;height:156px"><h3><i>Quem decide</i>O acesso mora no banco</h3><div style="columns:2">${D.acesso.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div></div>`;

  const cab = `<header class="cab"><div><h1>Quem abre o quê: <em>cada papel é 1 linha</em></h1></div>
<p><b>${N} abas, ${LIN.length} papéis.</b> Leia de cima para baixo em cada coluna: quem abre a aba, o que tem nela e quem cuida dela no Escritório. Onde as linhas se encontram, mais de 1 papel abre a mesma aba.</p></header>`;
  const rod = `<div class="rod" style="left:28px;top:777px">Folha 2 de ${TOTAL} · ${nPar} paradas, ${nCon} estações de conexão, ${D.escritorio.total} funcionários</div>`;
  return `<section class="mapab f1">${cab}<svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${fundo}${svg}</svg>${html}${rod}</section>`;
}

/* ============================================================ FOLHA 3: A CENTRAL NO TEMPO */
function folha3() {
  let svg = '', html = '';
  const div = (cls, x, y, w, corpo, extra = '') => `<div class="${cls}" style="left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}${extra}">${corpo}</div>`;
  html += `<header class="cab2"><h1>A Central no tempo: <em>do Parcelas à fila</em></h1><p>O que já foi feito, com a data de cada passo, e o que está na fila de trabalho. As datas saem do histórico do repositório; a fila, do arquivo docs/FILA.md.</p></header>`;
  html += div('porq', 600, 28, 494, `<h3>Por que a Central existe</h3>${D.sistema.porque.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}`);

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

  // o tamanho hoje
  const e = D.escritorio, d = D.dados;
  html += div('proj', 600, 146, 494, `<h3>O tamanho hoje, contado no código</h3><div class="nums"><p><b>${D.abas.length}</b>abas</p><p><b>${e.total}</b>funcionários</p><p><b>${d.tabelasDoApp}</b>tabelas</p><p><b>${d.arquivosDeTeste}</b>arquivos de teste</p></div><small>Contado no ramo de trabalho em ${D.geradoEm.split('-').reverse().join('/')}. Teste é a conferência automática que roda antes de cada entrega.</small>`);

  // B. a fila, em 4 trechos
  const T = D.fila.trechos;
  const yZ = 352, yZb = 596, yL = 474, S = 38;
  html += div('fita', 28, 301, 0, `A fila de trabalho em ${T.length} trechos, como estava em ${D.fila.data}`);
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
  html += div('caixa regua2', 28, yC, 220, `<h3>Pronto só com prova</h3><div>${D.pronto.map(([a, b], i) => `<span${i === 2 ? ' class="v"' : ''}><i>${esc(a)}</i>${esc(b)}</span>`).join('')}</div>`, `height:${hC}px;`);
  html += div('caixa aberto', 258, yC, 184, `<h3>Ainda em aberto</h3>${D.emAberto.tempo.map(s => `<p>${esc(s)}</p>`).join('')}`, `height:${hC}px;`);
  html += div('final', 452, yC, 586, `<h3><i>Estação final</i>O combinado: nunca sem o "pode" do dono</h3><div>${D.nuncaSemPode.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div>`, `height:${hC}px;`);
  svg += `<circle cx="1050" cy="${yFim}" r="11" fill="${CARTAO}" stroke="${TINTA}" stroke-width="3"/><circle cx="1050" cy="${yFim}" r="4.5" fill="${TINTA}"/>`;
  html += `<div class="rod" style="left:28px;top:774px">Folha 3 de ${TOTAL} · ${total} itens na fila · vermelho: os ${nEspera} que esperam o dono</div>`;
  return `<section class="mapab f2"><svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${svg}</svg>${html}</section>`;
}

/* ============================================================ FOLHAS 4 E 5: OS PROCESSOS, ETAPA POR ETAPA */
function folhaProcessos(n, titulo, lead, lista) {
  const F = folha(n);
  F.txt('sobre', 60, 20, `Folha ${n} de ${TOTAL}`);
  F.txt('tit', 60, 33, titulo);
  F.txt('lead', 560, 34, lead, 'width:532px');
  const XA = 60, WR = 138, X0 = 222, X1 = 1092, GAP = 62, H = 66;
  const y0 = 92, passo = (758 - y0 - H) / (lista.length - 1);
  let nPassos = 0;
  lista.forEach((p, i) => {
    const y = Math.round(y0 + i * passo), cy = y + H / 2, k = p.passos.length;
    const w = (X1 - X0 - (k - 1) * GAP) / k;
    // o nome do processo: bloco preto numerado, de onde a linha parte
    F.no({ x: XA, y, w: WR, h: H, fill: TINTA, cls: 'br proc', pad: '4px 8px 4px 40px', t: `<b class="t">${esc(p.nome)}</b>${k} etapas` });
    F.html.push(`<div class="etn" style="left:${XA + 6}px;top:${y}px;width:30px;height:${H}px">${i + 1}</div>`);
    F.seta([[XA + WR, cy], [X0, cy]], '');
    p.passos.forEach(([txt, tipo], j) => {
      nPassos++;
      const x = Math.round(X0 + j * (w + GAP));
      const t = `<span class="pt">${esc(txt)}</span>`;
      if (tipo === 'pode') F.no({ forma: 'trava', x, y, w, h: H, fill: VERM, stroke: VERM, cls: 'br', pad: '2px 18px', t });
      else if (tipo === 'trava') F.no({ forma: 'trava', x, y, w, h: H, sw: 2, pad: '2px 18px', t });
      else if (tipo === 'fim') F.no({ forma: 'passo', x, y, w, h: H, sw: 2.6, pad: '3px 10px', t: `<span class="pt f">${esc(txt)}</span>` });
      else F.no({ forma: 'passo', x, y, w, h: H, pad: '3px 10px', t });
      F.html.push(`<div class="pn" style="left:${x + 9}px;top:${y - 7}px">${j + 1}</div>`);
      if (j < k - 1) F.seta([[x + w, cy], [x + w + GAP, cy]], esc(p.verbos[j]), { ly: cy - 9 });
    });
  });
  // como ler
  const yl = 770;
  F.txt('sobre cz', 60, yl, 'Como ler');
  const lg = [
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${TINTA}"/>`, 'o processo'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'etapa'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'condição: só segue se'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${VERM}" stroke="${VERM}" stroke-width="1.4"/>`, 'espera o dono'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.6"/>`, 'onde o processo chega'],
    [`<path d="M0 6h20" stroke="${TINTA}" stroke-width="1.4" marker-end="url(#p${n})"/>`, 'seta com verbo'],
  ];
  let x = 126;
  for (const [g, t] of lg) {
    F.svg.push(`<g transform="translate(${x} ${yl})">${g}</g>`);
    F.txt('leg', x + 28, yl - 1, t);
    x += 28 + t.length * 5.2 + 14;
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
.mapab .regua2 h3{margin-bottom:9px}
`;
const css = fs.readFileSync(path.join(__dirname, 'estilo-base.css'), 'utf8') + extra;
const out = `<title>Mapa da Central</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&family=Bebas+Neue&display=swap">
<style>${css}</style>
${folha1()}
${folha2()}
${folha3()}
${folhaProcessos(4, 'Os processos de <em>quem usa</em>', 'O que acontece, etapa por etapa, quando a família usa a Central. Leia cada linha da esquerda para a direita: bloco preto, etapa, verbo, etapa.', D.processos.uso)}
${folhaProcessos(5, 'Os processos <em>do time</em>', 'Como uma ideia vira mudança no app sem estragar o que já existe. Vermelho é onde o trabalho para e espera o dono.', D.processos.time)}
<style>html,body{margin:0;background:#d9d3c7}@media print{html,body{background:#f1ede6}}section{margin:0 auto 10px}@media print{section{margin:0}}</style>
<script>(function(){function a(){var k=Math.min(1,document.documentElement.clientWidth/1122);document.querySelectorAll("section").forEach(function(s){s.style.zoom=window.matchMedia("print").matches?1:k;});}a();window.addEventListener("resize",a);})();</script>
`;
if (/—|–/.test(out)) throw new Error('travessão no texto');
fs.writeFileSync(path.join(__dirname, 'mapa-central.html'), out);
console.log('ok', out.length, 'bytes');

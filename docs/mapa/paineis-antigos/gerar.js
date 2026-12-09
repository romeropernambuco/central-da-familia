// Gera mapa-paineis.html: o mapa dos 2 painéis antigos da Central (Parcelas da Família e Milhas ou Dinheiro).
// Folha 1: capa em mapa mental. Folha 2: como funcionam (conexões). Folha 3: quem abre cada bloco (metrô dos papéis).
// Folha 4: os painéis no tempo (caminho, o que roda sozinho, pendências). Folhas 5 e 6: processos, etapa por etapa.
// Os fatos vêm de dados-mapa.json (node montar-dados.js). Aqui só ficam posição, forma e o verbo de cada seta.
// Uso: node gerar.js
const fs = require('fs');
const path = require('path');
const { folha, TINTA, PAPEL, CARTAO, VERM } = require('./desenho.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-mapa.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const r1 = n => Math.round(n * 10) / 10;
const N = D.numeros;
const NP = D.processos.length;
const TOTAL = 4 + NP; // capa, como funcionam, quem abre, no tempo e as folhas de processos
const QUEM = { dono: 'Dono', pessoa: 'Quem usa', painel: 'Painel', banco: 'Banco de dados', time: 'Time', rot: 'Rotina' };
const ic = s => `<svg width="30" height="23" viewBox="0 0 34 26">${s}</svg>`;

/* ============================================================ FOLHA 1: A CAPA, EM MAPA MENTAL */
function capa() {
  const F = folha(0);
  F.txt('sobre', 60, 20, `Folha 1 de ${TOTAL} · comece por aqui`);
  F.txt('tit', 60, 33, 'Os 2 painéis antigos: <em>o mapa do mapa</em>');
  F.txt('lead', 640, 34, 'No centro, os 2 painéis. Em volta, as folhas deste mapa e o que cada uma responde. Siga o ramo da pergunta que você tem.', 'width:452px');
  const cx = 561, cy = 418, r = 80;
  const nomes = l => l.map(q => q.nome.toLowerCase().replace(/"/g, '')).join(', ');
  const ramos = [
    ['Como funcionam', 'explica', ['quem entra, os ' + N.blocos + ' blocos e onde o dado mora', 'o resumo para a Central, como se publica e as regras']],
    ['Quem abre o quê', 'separa', [D.papeis.length + ' papéis, 1 linha para cada', 'o que tem em cada bloco e onde ele grava']],
    ['Os painéis no tempo', 'data', [D.historia.length + ' passos com data, até ' + D.fila.data.slice(0, 5), 'o que roda sozinho e as ' + D.fila.itens.length + ' pendências do manual']],
    ...D.processos.map(p => ['Processos ' + p.curto, 'conta', [p.lista.length + ' processos, etapa por etapa', nomes(p.lista.slice(0, 3)) + (p.lista.length > 3 ? ' e mais ' + (p.lista.length - 3) : '')]]),
  ];
  const lado = Math.ceil(ramos.length / 2), W = 300, H = 112;
  const yTop = 150, passo = (700 - yTop - H) / (lado - 1);
  ramos.forEach(([nome, verbo, pts], i) => {
    const esq = i < lado, k = esq ? i : i - lado, nl = esq ? lado : ramos.length - lado;
    const y = Math.round(nl === lado ? yTop + k * passo : yTop + passo / 2 + k * passo), ny = y + H / 2;
    const x = esq ? 60 : 1062 - W;
    const borda = esq ? x + W : x;
    // sai do círculo num ponto próprio, dobra num corredor próprio e chega no meio do balão
    const ang = (k - (nl - 1) / 2) * 0.5;
    const ex = cx + (esq ? -1 : 1) * r * Math.cos(ang), ey = cy + r * Math.sin(ang);
    const meio = Math.abs(k - (nl - 1) / 2) < 0.4;
    const dob = esq ? (meio ? 398 : 432) : (meio ? 724 : 690);
    F.seta([[ex, ey], [dob, ey], [dob, ny], [borda, ny]], verbo, { lx: (dob + borda) / 2, ly: ny });
    F.no({ forma: 'passo', x, y, w: W, h: H, cls: 'capa', sw: 1.8, t: `<b class="t">Folha ${i + 2} · ${esc(nome)}</b><span class="cd">${pts.map(esc).join('<br>')}</span>` });
  });
  F.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="none" stroke="${TINTA}" stroke-width="1.4"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${TINTA}"/>`);
  F.html.push(`<div class="n br centro" style="left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px"><i class="k">Parcelas<br>e Milhas</i>os 2 painéis antigos<br>da Central</div>`);
  F.seta([[cx, cy - r - 7], [cx, 250]], 'têm', { ly: (cy - r - 7 + 250) / 2 });
  F.no({ x: cx - 100, y: 150, w: 200, h: 100, sw: 1.8, t: `<div class="nums"><p><b>${N.blocos}</b>blocos</p><p><b>${N.colecoes}</b>coleções</p></div><div class="nums" style="margin-top:6px"><p><b>${N.processos}</b>processos</p><p><b>${N.etapas}</b>etapas</p></div>` });
  F.seta([[cx, cy + r + 7], [cx, 578]], 'ainda falta', { ly: (cy + r + 7 + 578) / 2, cor: VERM, cls: 'vm' });
  F.no({ x: cx - 118, y: 578, w: 236, h: 150, fill: 'none', stroke: VERM, dash: '5 4', cls: 'ab', pad: '6px 10px', t: `<b class="t">Ainda fora do mapa</b><span class="cd" style="text-align:left">${D.aindaForaDoMapa.map(s => '· ' + esc(s)).join('<br>')}</span>` });
  F.txt('leg', 60, 768, `Lido no ramo ${D.fonte.ramo} do repositório, última mudança em ${D.fonte.ultimoCommit}. Bloco é cada caixa da tela. Coleção é cada gaveta de dados dentro da tabela do banco.`);
  return F.fim();
}

/* ============================================================ FOLHA 2: COMO FUNCIONAM */
function folhaConexoes() {
  const F = folha(1);
  const E0 = 84, E1 = 1092;
  F.txt('sobre', E0, 20, `Folha 2 de ${TOTAL}`);
  F.txt('tit', E0, 33, 'Como os 2 painéis <em>funcionam</em>');
  F.txt('lead', 600, 34, esc(D.sistema.frase) + ` São ${N.blocos} blocos, ${N.colecoes} coleções e ${D.papeis.length} papéis.`, 'width:492px');

  const camadas = [[88, 172, '1 · Quem entra'], [200, 292, '2 · Telas'], [330, 424, '3 · Dados'], [462, 556, '4 · Resumo'], [592, 664, '5 · Publicar'], [696, 758, '6 · Regras']];
  for (const [a, b, t] of camadas) {
    F.svg.push(`<path d="M47 ${a}V${b}" stroke="${TINTA}" stroke-width="1.5"/><path d="M47 ${a}h5M47 ${b}h5" stroke="${TINTA}" stroke-width="1.5"/>`);
    F.html.push(`<div class="lomb" style="left:36px;top:${(a + b) / 2}px">${t}</div>`);
  }
  const pessoa = (x, y, r, nome, sub, cheio) => {
    F.svg.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${cheio ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="${cheio ? 0 : 1.5}"/>`);
    F.html.push(`<div class="n pes${cheio ? ' br' : ''}" style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px"><b>${nome}</b><i>${sub}</i></div>`);
  };
  const nBl = id => D.blocos.filter(b => b.abre.includes(id)).length;
  const papel = id => D.papeis.find(p => p.id === id);
  const doP = D.blocos.filter(b => b.painel === 'parcelas'), doM = D.blocos.filter(b => b.painel === 'milhas');

  // ---------- camada 1: quem entra e por onde
  const y1 = 122;
  pessoa(118, y1, 34, 'Dono', nBl('dono') + ' blocos', true);
  pessoa(198, y1, 30, 'Andreza', nBl('andreza') + ' blocos');
  F.papel(118, 159, esc(papel('dono').resumo));
  F.papel(204, 159, esc(papel('andreza').resumo), 'e');
  F.seta([[228, y1], [300, y1]], 'entram com', { ly: y1 - 9 });
  F.no({ x: 300, y: 92, w: 150, h: 60, t: `<b class="t">E-mail e senha</b>na 1ª entrada, troca a senha provisória` });
  F.seta([[450, y1], [514, y1]], 'passa por', { ly: y1 - 9 });
  F.no({ forma: 'trava', x: 514, y: 88, w: 196, h: 68, sw: 2.2, pad: '4px 22px', t: `<b class="f">O banco decide quem vê e quem mexe</b>sem conta, nada` });
  pessoa(1052, y1, 34, 'Sem<br>conta', nBl('sem') + ' blocos');
  F.papel(1052, 159, 'só no aparelho');
  F.seta([[1018, y1], [960, y1]], 'abre', { ly: y1 - 9 });
  F.no({ x: 800, y: 92, w: 160, h: 60, t: `<b class="t">Endereço de Milhas</b>a calculadora abre sem pedir senha` });

  // ---------- camada 2: as telas, 1 cápsula por painel
  const PX = E0, PW = 580, MX = 700, MW = E1 - 700, yB = 184;
  const lista = bs => bs.map(b => `<span class="nb">${esc(b.nome)}</span>`).join(' · ');
  F.no({ forma: 'passo', x: PX, y: 200, w: PW, h: 92, pad: '4px 14px', t: `<b class="t">Parcelas da Família · ${N.blocosParcelas + N.janelasParcelas} blocos (${N.janelasParcelas} em janela)</b><span class="f">${lista(doP)}</span><span style="margin-top:3px">diz quanto do mês está livre e se uma compra nova cabe nos próximos 12 meses</span>` });
  F.no({ forma: 'passo', x: MX, y: 200, w: MW, h: 92, pad: '4px 14px', t: `<b class="t">Milhas ou Dinheiro · ${N.blocosMilhas + 1} blocos (1 é o Entrar)</b><span class="f">${lista(doM.slice(0, 3))}</span><span style="margin-top:3px">traduz milhas em reais e diz se a passagem vale em milhas ou em dinheiro</span>` });
  const cP = 374, cM = 760, cS = 880;
  F.seta([[612, 156], [612, yB]], 'libera', { ly: 170, semPonta: true });
  F.svg.push(`<path d="M${cP} ${yB}H${cM}" stroke="${TINTA}" stroke-width="1.4" fill="none"/>`);
  F.seta([[cP, yB], [cP, 200]], '');
  F.seta([[cM, yB], [cM, 200]], '');
  F.ponto(612, yB);
  F.seta([[cS, 152], [cS, 200]], 'leva direto a', { lx: cS + 6, ly: 176, al: 'e' });

  // ---------- camada 3: onde o dado mora
  F.no({ x: E0, y: 330, w: 190, h: 94, t: `<b class="t">Neste aparelho · Parcelas</b>só entra em uso se o banco não responder em 10 segundos` });
  F.no({ x: 336, y: 330, w: 290, h: 94, fill: TINTA, cls: 'br', t: `<i class="k">Banco: 1 tabela, docs</i><span class="lin">Parcelas: ${N.colecoesParcelas.length} coleções · Milhas: ${N.colecoesMilhas.length} coleção</span><span class="lin">3 chaves: painel, coleção e documento</span>` });
  F.no({ x: 690, y: 330, w: 216, h: 94, t: `<b class="t">Histórico</b>tudo que é mudado ou apagado deixa a versão anterior guardada` });
  F.no({ x: 946, y: 330, w: 146, h: 94, t: `<b class="t">Neste aparelho · Milhas</b>sem conta, o milheiro fica só aqui` });
  F.seta([[179, 292], [179, 330]], 'sem banco, usa', { ly: 311 });
  F.seta([[420, 292], [420, 330]], 'grava', { ly: 311 });
  F.seta([[626, 377], [690, 377]], 'copia em', { ly: 368 });
  F.seta([[cM, 292], [cM, 311], [560, 311], [560, 330]], 'com conta, grava o milheiro', { lx: 662, ly: 311 });
  F.seta([[1019, 292], [1019, 330]], 'sem conta, guarda', { ly: 311 });

  // ---------- camada 4: o resumo que o Parcelas entrega
  F.data({ x: E0, y: 462, w: 300, h: 94, faixa: 'Resumo atual · 1 documento', t: `o livre do mês, o farol, as parcelas do mês, o dia a dia e o "pode comprometer"` });
  F.seta([[420, 424], [420, 443], [234, 443], [234, 462]], 'o Parcelas grava sozinho', { lx: 327, ly: 443 });
  F.no({ x: 470, y: 462, w: 210, h: 94, t: `<b class="t">2 rotinas da Central</b>"atualiza a Central" e "fecha o mês": leem o resumo, não refazem a conta` });
  F.seta([[384, 509], [470, 509]], 'falta ligar', { ly: 500, cor: VERM, cls: 'vm', tr: true });
  F.no({ forma: 'passo', x: 790, y: 474, w: 302, h: 70, fill: 'none', stroke: VERM, dash: '5 4', cls: 'ab', t: `<b class="t">Painel antigo do Parcelas</b><span class="cd">virou arquivo, só com exemplos, fora do repositório</span>` });
  F.seta([[680, 509], [790, 509]], 'hoje ainda leem', { ly: 500, cor: VERM, cls: 'vm' });

  // ---------- camada 5: como uma mudança chega ao painel
  const pub = [['Arquivo do painel', 'muda em cima do que existe: mesmas telas, ordem e blocos'], ['Cópia local', 'com banco simulado, nunca o banco real'], ['Conferência', 'celular de 390 px e computador, sem rolar de lado'], ['Registro da mudança', 'com mensagem clara do que mudou'], ['No ar', 'no mesmo endereço de sempre']];
  const verbos = ['testa em', 'passa por', 'salva em', 'publica'];
  const xp = i => E0 + i * 217, yp = 628;
  pub.forEach(([t, sub], i) => {
    const x = xp(i);
    if (i === 3) F.data({ x, y: 594, w: 140, h: 68, faixa: t, t: esc(sub) });
    else if (i === 2) F.no({ forma: 'trava', x, y: 594, w: 140, h: 68, pad: '2px 18px', t: `<b class="t">${t}</b>${esc(sub)}` });
    else if (i === 4) F.no({ forma: 'passo', x, y: 594, w: 140, h: 68, fill: TINTA, cls: 'br', t: `<b class="t">${t}</b>${esc(sub)}` });
    else F.no({ forma: i ? 'passo' : 'ret', x, y: 594, w: 140, h: 68, t: `<b class="t">${t}</b>${esc(sub)}` });
    if (i < 4) F.seta([[x + 140, yp], [x + 217, yp]], verbos[i], { ly: yp - 9 });
  });

  // ---------- camada 6: regras e o que está em aberto
  const R = ['1 lugar para cada coisa: tela no repositório, dado no banco', 'Antes de criar tabela ou painel, listar o que já existe', 'Só cria conta quem está na lista de convites'];
  [[E0, 220], [318, 220], [552, 200]].forEach(([x, w], i) => F.no({ forma: 'trava', x, y: 696, w, h: 62, pad: '2px 20px', t: `<b class="f">${esc(R[i])}</b>` }));
  F.no({ x: 790, y: 684, w: 302, h: 80, fill: 'none', stroke: VERM, dash: '5 4', cls: 'ab', pad: '2px 8px', t: `<b class="t">Ainda em aberto</b><span class="cd">${D.emAberto.funciona.map(esc).join('<br>')}</span>` });

  // ---------- como ler
  const yl = 770;
  F.txt('sobre cz', E0, yl, 'Como ler');
  const lg = [
    [`<circle cx="11" cy="6" r="6.5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'quem usa'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'tela'],
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'peça que guarda dado'],
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/><rect x="0" y="0" width="22" height="5" fill="${TINTA}"/>`, 'documento ou versão'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'trava ou regra'],
    [`<path d="M0 6h20" stroke="${TINTA}" stroke-width="1.4" marker-end="url(#p1)"/>`, 'seta com verbo'],
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="none" stroke="${VERM}" stroke-width="1.4" stroke-dasharray="3 2.5"/>`, 'vermelho: ainda em aberto'],
  ];
  let x = 150;
  for (const [g, t] of lg) {
    F.svg.push(`<g transform="translate(${x} ${yl})">${g}</g>`);
    F.txt('leg', x + 28, yl - 1, t);
    x += 28 + t.length * 5.2 + 12;
  }
  return F.fim();
}

/* ============================================================ FOLHA 3: QUEM ABRE CADA BLOCO */
function folhaPapeis() {
  let svg = '', html = '', fundo = '';
  const B = D.blocos, NB = B.length;
  const X0 = 190, X1 = 1066, W = (X1 - X0) / (NB - 1);
  const X = c => r1(X0 + c * W);
  const LIN = D.papeis.map(p => p.id);
  const Y = l => 204 + l * 58;
  const yTem = Y(2) + 44, yBanco = 468;

  // os 2 painéis no topo
  const grupos = [['parcelas', 'Parcelas da Família'], ['milhas', 'Milhas ou Dinheiro']];
  grupos.forEach(([g, nome], i) => {
    const cs = B.map((b, c) => (b.painel === g ? c : -1)).filter(c => c >= 0);
    const a = X(cs[0]) - W / 2, b = X(cs[cs.length - 1]) + W / 2;
    if (i % 2 === 1) fundo += `<rect x="${r1(a)}" y="106" width="${r1(b - a)}" height="${yBanco + 62 - 106}" fill="${CARTAO}" opacity=".6"/>`;
    html += `<div class="et" style="left:${r1(a + 3)}px;top:84px;width:${r1(b - a - 6)}px"><b>${i + 1}</b><span><i>${esc(nome)}</i>${cs.length} blocos</span></div>`;
  });
  html += `<div class="et lin" style="left:28px;top:84px;width:${r1(X0 - W / 2 - 28 - 3)}px"><span><i>${LIN.length} linhas</i>quem abre</span></div>`;

  const xa = 110, xb = X(NB - 1) + 26;
  const trilho = (l, y) => {
    if (l === 0) return `<line class="tr" x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${TINTA}" stroke-width="8"/>`;
    if (l === 1) return `<line class="tr" x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${TINTA}" stroke-width="4" stroke-dasharray="13 6"/>`;
    return `<line class="tr" x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${TINTA}" stroke-width="5" stroke-dasharray="0.1 9" stroke-linecap="round"/>`;
  };
  D.papeis.forEach((p, l) => {
    const n = B.filter(b => b.abre.includes(p.id)).length;
    svg += trilho(l, Y(l));
    html += `<div class="pes" style="left:28px;top:${Y(l) - 13}px"><b>${esc(p.nome)}</b><span>${esc(p.resumo)}<br>${n} paradas</span></div>`;
  });

  let nCon = 0, nPar = 0, nSo = 0, nGrava = 0;
  B.forEach((b, c) => {
    const x = X(c);
    const ls = b.abre.map(id => LIN.indexOf(id));
    if (ls.length > 1) {
      nCon++;
      const la = Math.min(...ls), lb = Math.max(...ls);
      svg += `<rect class="cap" x="${x - 9}" y="${Y(la) - 12}" width="18" height="${Y(lb) - Y(la) + 24}" rx="9" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.2"/>`;
      ls.forEach(l => { nPar++; svg += `<circle cx="${x}" cy="${Y(l)}" r="${l === 0 ? 4.6 : 3.6}" fill="${l === 0 ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="1.8"/>`; });
    } else {
      nPar++; nSo++;
      svg += `<circle cx="${x}" cy="${Y(0)}" r="6.4" fill="${CARTAO}" stroke="${VERM}" stroke-width="3"/>`;
    }
    html += `<div class="lab aba" style="left:${x}px;top:${Y(0) - 20}px;transform:translate(-50%,-100%)"><b>${b.curto}</b></div>`;
    html += `<div class="lab cuida" style="left:${r1(x - W / 2 + 2)}px;top:${yTem}px;width:${r1(W - 4)}px">${b.tem.map(esc).join('<br>')}</div>`;
    if (b.grava) {
      nGrava++;
      svg += `<circle cx="${x}" cy="${yBanco}" r="7" fill="${TINTA}"/>`;
      html += `<div class="lab cuida" style="left:${r1(x - W / 2 + 2)}px;top:${yBanco + 14}px;width:${r1(W - 4)}px"><b>${esc(b.grava)}</b></div>`;
    } else {
      svg += `<circle cx="${x}" cy="${yBanco}" r="7" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.6" stroke-dasharray="3 2.5"/>`;
      html += `<div class="lab cuida" style="left:${r1(x - W / 2 + 2)}px;top:${yBanco + 14}px;width:${r1(W - 4)}px">só mostra</div>`;
    }
  });
  svg = `<line class="tr" x1="${xa}" x2="${xb}" y1="${yBanco - 2.6}" y2="${yBanco - 2.6}" stroke="${TINTA}" stroke-width="2"/><line class="tr" x1="${xa}" x2="${xb}" y1="${yBanco + 2.6}" y2="${yBanco + 2.6}" stroke="${TINTA}" stroke-width="2"/>` + svg;
  html += `<div class="pes" style="left:28px;top:${yTem}px"><b style="background:none;color:${TINTA};border:1.5px solid ${TINTA};line-height:25px">O que tem</b></div>`;
  html += `<div class="pes" style="left:28px;top:${yBanco - 13}px"><b>Banco</b><span>em que coleção<br>o bloco grava</span></div>`;

  const yC = 548;
  const itens = [
    [ic(`<line x1="0" x2="34" y1="13" y2="13" stroke="${TINTA}" stroke-width="3"/><circle cx="17" cy="13" r="6.4" fill="${CARTAO}" stroke="${VERM}" stroke-width="3"/>`), '<b class="v">Parada vermelha</b>só o dono abre: é onde está o dinheiro'],
    [ic(`<line x1="0" x2="34" y1="7" y2="7" stroke="${TINTA}" stroke-width="2.5"/><line x1="0" x2="34" y1="19" y2="19" stroke="${TINTA}" stroke-width="2.5"/><rect x="10" y="1" width="14" height="24" rx="7" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2"/><circle cx="17" cy="7" r="3.6" fill="${TINTA}"/><circle cx="17" cy="19" r="3" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.6"/>`), '<b>Conexão</b>os 3 papéis abrem o mesmo bloco'],
    [ic(`<line x1="0" x2="34" y1="10.4" y2="10.4" stroke="${TINTA}" stroke-width="2"/><line x1="0" x2="34" y1="15.6" y2="15.6" stroke="${TINTA}" stroke-width="2"/><circle cx="17" cy="13" r="7" fill="${TINTA}"/>`), '<b>Ponto cheio</b>o bloco grava no banco, na coleção escrita embaixo'],
    [ic(`<line x1="0" x2="34" y1="10.4" y2="10.4" stroke="${TINTA}" stroke-width="2"/><line x1="0" x2="34" y1="15.6" y2="15.6" stroke="${TINTA}" stroke-width="2"/><circle cx="17" cy="13" r="7" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.6" stroke-dasharray="3 2.5"/>`), '<b>Ponto vazio</b>o bloco só mostra a conta, não grava nada'],
  ];
  const hC = 216;
  html += `<div class="leg curta" style="left:28px;top:${yC}px;width:270px;height:${hC}px"><h3>Como ler o mapa</h3>${itens.map(([i, t]) => `<p>${i}<span>${t}</span></p>`).join('')}</div>`;
  html += `<div class="caixa aberto" style="left:308px;top:${yC}px;width:262px;height:${hC}px"><h3>Ainda em aberto</h3>${D.emAberto.blocos.map(s => `<p>${esc(s)}</p>`).join('')}</div>`;
  html += `<div class="final" style="left:580px;top:${yC}px;width:514px;height:${hC}px"><h3><i>Quem decide</i>O acesso mora no banco</h3><div style="columns:2">${D.acesso.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div></div>`;

  const cab = `<header class="cab"><div><h1>Quem abre o quê: <em>cada papel é 1 linha</em></h1></div>
<p><b>${NB} blocos, ${LIN.length} papéis.</b> Leia de cima para baixo em cada coluna: quem abre o bloco, o que tem nele e em que coleção do banco ele grava. Onde as linhas se encontram, mais de 1 papel abre o mesmo bloco.</p></header>`;
  const rod = `<div class="rod" style="left:28px;top:777px">Folha 3 de ${TOTAL} · ${nPar} paradas, ${nCon} estações de conexão, ${nSo} blocos só do dono, ${nGrava} blocos que gravam</div>`;
  return `<section class="mapab f1">${cab}<svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${fundo}${svg}</svg>${html}${rod}</section>`;
}

/* ============================================================ FOLHA 4: OS PAINÉIS NO TEMPO */
function folhaTempo() {
  let svg = '', html = '';
  const div = (cls, x, y, w, corpo, extra = '') => `<div class="${cls}" style="left:${x}px;top:${y}px;${w ? `width:${w}px;` : ''}${extra}">${corpo}</div>`;
  html += `<header class="cab2"><h1>Os painéis no tempo: <em>de 07/11 a 30/11</em></h1><p>O que já foi feito, com a data de cada passo, o que roda sozinho e o que ficou pendente. As datas saem do histórico do ramo ${D.fonte.ramo}; as pendências, do manual (README.md).</p></header>`;
  html += div('porq', 660, 28, 434, `<h3>Por que estes painéis existem</h3>${D.sistema.porque.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}`);

  // A. o caminho até aqui
  const yA = 222, H = D.historia, xh = i => 84 + i * 64;
  html += div('fita', 28, 130, 0, 'O caminho até aqui');
  svg += `<line class="tr" x1="34" x2="${xh(H.length - 1)}" y1="${yA}" y2="${yA}" stroke="${TINTA}" stroke-width="8"/><line x1="34" x2="34" y1="${yA - 9}" y2="${yA + 9}" stroke="${TINTA}" stroke-width="3"/>`;
  H.forEach(([data, txt], i) => {
    const x = xh(i), acima = i % 2 === 1, fim = i === H.length - 1;
    svg += `<circle cx="${x}" cy="${yA}" r="10" fill="${fim ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="2.4"/><text x="${x}" y="${yA + 4.2}" text-anchor="middle" class="nst"${fim ? ' style="fill:#fff"' : ''}>${i + 1}</text>`;
    const w = 110;
    const lx = Math.max(28, x - w / 2);
    html += div('est', lx, acima ? yA - 16 : yA + 16, w, `<b>${data}</b>${esc(txt)}`, acima ? 'transform:translateY(-100%);' : '');
  });
  html += div('proj', 660, 148, 434, `<h3>O tamanho hoje, contado no código</h3><div class="nums"><p><b>${N.paineis}</b>painéis</p><p><b>${N.blocos}</b>blocos</p><p><b>${N.colecoes}</b>coleções</p><p><b>${N.commits}</b>mudanças salvas</p></div><small>Contado no ramo ${D.fonte.ramo} em ${D.geradoEm.split('-').reverse().join('/')}. O banco não foi aberto: as coleções saem do código.</small>`);

  // B. o que roda sozinho: do segundo ao mês
  const R = D.rodaSozinho, yR = 388, xr = i => 96 + i * 132;
  html += div('fita', 28, 296, 0, `O que roda sozinho: ${R.length} prazos, do mais curto ao mais longo`);
  html += div('tur', 440, 300, 0, 'Nenhuma hora do dia está escrita no código: são só intervalos. A linha não está em escala.');
  svg += `<line class="tr" x1="40" x2="${xr(R.length - 1) + 44}" y1="${yR}" y2="${yR}" stroke="${TINTA}" stroke-width="2.2"/><path d="M${xr(R.length - 1) + 35} ${yR - 8}l9 8l-9 8" fill="none" stroke="${TINTA}" stroke-width="2.2"/>`;
  R.forEach(([quando, quem, txt], i) => {
    const x = xr(i), acima = i % 2 === 0;
    svg += `<circle cx="${x}" cy="${yR}" r="5.8" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.3"/>`;
    html += div('est', x - 62, acima ? yR - 14 : yR + 14, 124, `<b>${esc(quando)}</b><i style="font-style:normal;font-weight:600;color:#161513">${esc(quem)}:</i> ${esc(txt)}`, acima ? 'transform:translateY(-100%);' : '');
  });

  // C. a fila: as pendências do manual
  const T = D.fila.itens, yL = 524, xf = i => 150 + i * 196;
  const nEsp = T.filter(t => t.espera).length;
  html += div('fita', 28, 470, 0, `A fila: 4 pendências do manual, em ${T.length} paradas, como estava em ${D.fila.data}`);
  svg += `<line class="tr" x1="40" x2="${xf(T.length - 1) + 60}" y1="${yL}" y2="${yL}" stroke="${TINTA}" stroke-width="8"/><line x1="40" x2="40" y1="${yL - 9}" y2="${yL + 9}" stroke="${TINTA}" stroke-width="3"/>`;
  T.forEach((t, i) => {
    const x = xf(i);
    if (t.espera) svg += `<rect x="${x - 5}" y="${yL - 15}" width="10" height="30" rx="3" fill="${VERM}" stroke="${CARTAO}" stroke-width="1.5"/><path d="M${x - 9} ${yL - 8}h18M${x - 9} ${yL}h18M${x - 9} ${yL + 8}h18" stroke="${VERM}" stroke-width="2.4" stroke-linecap="round"/>`;
    else if (t.duvida) svg += `<circle cx="${x}" cy="${yL}" r="7" fill="${PAPEL}" stroke="${VERM}" stroke-width="2" stroke-dasharray="3 2.5"/>`;
    else svg += `<circle cx="${x}" cy="${yL}" r="6" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.2"/>`;
    html += div('est', x - 86, yL + 20, 172, `<b${t.espera || t.duvida ? ' style="color:#c9301a"' : ''}>${i + 1} · ${esc(t.nome)}</b>${esc(t.sub)}`);
  });
  svg += `<circle cx="${xf(T.length - 1) + 60}" cy="${yL}" r="11" fill="${CARTAO}" stroke="${TINTA}" stroke-width="3"/><circle cx="${xf(T.length - 1) + 60}" cy="${yL}" r="4.5" fill="${TINTA}"/>`;

  // D. como ler, em aberto e o combinado
  const yC = 612, hC = 152;
  const itens = [
    [ic(`<line x1="0" x2="34" y1="13" y2="13" stroke="${TINTA}" stroke-width="3"/><rect x="12" y="1" width="10" height="24" rx="3" fill="${VERM}"/><path d="M8 7h18M8 13h18M8 19h18" stroke="${VERM}" stroke-width="2.2"/>`), '<b class="v">Catraca</b>espera alguém mandar o que falta'],
    [ic(`<line x1="0" x2="34" y1="13" y2="13" stroke="${TINTA}" stroke-width="3"/><circle cx="17" cy="13" r="7" fill="${PAPEL}" stroke="${VERM}" stroke-width="2" stroke-dasharray="3 2.5"/>`), '<b class="v">Tracejado</b>manual e código dizem coisas diferentes'],
    [ic(`<line x1="0" x2="34" y1="13" y2="13" stroke="${TINTA}" stroke-width="3"/><circle cx="17" cy="13" r="6" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.2"/>`), '<b>Parada</b>1 pendência, na ordem do manual'],
  ];
  html += `<div class="leg curta" style="left:28px;top:${yC}px;width:250px;height:${hC}px"><h3>Como ler a fila</h3>${itens.map(([i, t]) => `<p>${i}<span>${t}</span></p>`).join('')}</div>`;
  html += div('caixa aberto', 288, yC, 240, `<h3>Ainda em aberto</h3>${D.emAberto.tempo.map(s => `<p>${esc(s)}</p>`).join('')}`, `height:${hC}px;`);
  html += div('final', 538, yC, 556, `<h3><i>Estação final</i>O combinado: 1 lugar para cada coisa</h3><div>${D.combinado.map((s, i) => `<p><b>${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div>`, `height:${hC}px;`);
  html += `<div class="rod" style="left:28px;top:774px">Folha 4 de ${TOTAL} · ${H.length} passos com data · ${R.length} prazos · 4 pendências em ${T.length} paradas · vermelho: as ${nEsp} que esperam alguém e a 1 em dúvida</div>`;
  return `<section class="mapab f2"><svg class="base" width="1122" height="793" viewBox="0 0 1122 793">${svg}</svg>${html}</section>`;
}

/* ============================================================ FOLHAS 5 E 6: OS PROCESSOS, ETAPA POR ETAPA */
function folhaProcessos(n, titulo, lead, lista) {
  const F = folha(n);
  F.txt('sobre', 60, 20, `Folha ${n} de ${TOTAL}`);
  F.txt('tit', 60, 33, titulo);
  F.txt('lead', 700, 34, lead, 'width:392px');
  if (lista.length > 7) throw new Error('mais de 7 processos na folha ' + n);
  const XA = 60, WR = 138, X0 = 222, X1 = 1092, GAP = 62, H = 66;
  const y0 = 92, passo = (758 - y0 - H) / (lista.length - 1);
  let nPassos = 0;
  lista.forEach((p, i) => {
    const y = Math.round(y0 + i * passo), cy = y + H / 2, k = p.passos.length;
    if (k > 5) throw new Error('mais de 5 etapas: ' + p.nome);
    if (p.verbos.length !== k - 1) throw new Error('falta verbo entre etapas: ' + p.nome);
    const w = (X1 - X0 - (k - 1) * GAP) / k;
    F.no({ x: XA, y, w: WR, h: H, fill: TINTA, cls: 'br proc', pad: '4px 8px 4px 40px', t: `<b class="t">${esc(p.nome)}</b>${k} etapas` });
    F.html.push(`<div class="etn" style="left:${XA + 6}px;top:${y}px;width:30px;height:${H}px">${i + 1}</div>`);
    F.seta([[XA + WR, cy], [X0, cy]], '');
    p.passos.forEach(([txt, tipo, quem], j) => {
      nPassos++;
      const hex = tipo === 'pode' || tipo === 'trava';
      if (txt.length > (hex ? 45 : 60)) throw new Error(`etapa com ${txt.length} letras (teto ${hex ? 45 : 60}): ${txt}`);
      const x = Math.round(X0 + j * (w + GAP));
      const t = `<span class="pt">${esc(txt)}</span>`;
      if (tipo === 'pode') F.no({ forma: 'trava', x, y, w, h: H, fill: VERM, stroke: VERM, cls: 'br', pad: '2px 18px', t });
      else if (tipo === 'trava') F.no({ forma: 'trava', x, y, w, h: H, sw: 2, pad: '2px 18px', t });
      else if (tipo === 'fim') F.no({ forma: 'passo', x, y, w, h: H, sw: 2.6, pad: '3px 10px', t: `<span class="pt f">${esc(txt)}</span>` });
      else F.no({ forma: 'passo', x, y, w, h: H, pad: '3px 10px', t });
      F.html.push(`<div class="pn" style="left:${x + (hex ? 17 : 9)}px;top:${y - 8}px">${j + 1}</div>`);
      if (!QUEM[quem]) throw new Error('etapa sem quem faz: ' + txt);
      F.html.push(`<div class="qm${tipo === 'pode' ? ' dn' : quem === 'banco' ? ' es' : ''}" style="left:${Math.round(x + w - (hex ? 17 : 9))}px;top:${y - 8}px">${QUEM[quem]}</div>`);
      if (j < k - 1) F.seta([[x + w, cy], [x + w + GAP, cy]], esc(p.verbos[j]), { ly: cy - 9 });
    });
  });
  const yl = 770;
  F.txt('sobre cz', 60, yl, 'Como ler');
  const lg = [
    [`<rect x="0" y="0" width="22" height="12" rx="2" fill="${TINTA}"/>`, 'o processo'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'etapa'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${CARTAO}" stroke="${TINTA}" stroke-width="1.4"/>`, 'condição: só segue se'],
    [`<path d="M5 0h12l5 6l-5 6h-12l-5 -6z" fill="${VERM}" stroke="${VERM}" stroke-width="1.4"/>`, 'espera o dono'],
    [`<rect x="0" y="0" width="22" height="12" rx="5" fill="${CARTAO}" stroke="${TINTA}" stroke-width="2.6"/>`, 'onde o processo chega'],
    [`<path d="M0 6h20" stroke="${TINTA}" stroke-width="1.4" marker-end="url(#p${n})"/>`, 'seta com verbo'],
    [`<rect x="0" y="0" width="22" height="12" rx="6" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.2"/>`, 'etiqueta: quem faz'],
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
.mapab .leg.curta p{padding:3px 0}
`;
const css = fs.readFileSync(path.join(__dirname, 'estilo-base.css'), 'utf8') + extra;
const out = `<title>Mapa dos 2 painéis antigos</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&family=Bebas+Neue&display=swap">
<style>${css}</style>
${capa()}
${folhaConexoes()}
${folhaPapeis()}
${folhaTempo()}
${D.processos.map((p, k) => folhaProcessos(5 + k, p.titulo, p.lead, p.lista)).join('\n')}
<style>html,body{margin:0;background:#d9d3c7}@media print{html,body{background:#f1ede6}}section{margin:0 auto 10px}@media print{section{margin:0}}</style>
<script>(function(){function a(){var k=Math.min(1,document.documentElement.clientWidth/1122);document.querySelectorAll("section").forEach(function(s){s.style.zoom=window.matchMedia("print").matches?1:k;});}a();window.addEventListener("resize",a);})();</script>
`;
if (/—|–/.test(out)) throw new Error('travessão no texto');
for (const [nome, re] of [['valor em reais', /R\$\s?\d/], ['e-mail', /[\w.]+@[\w.]+\.\w+/], ['endereço do banco', /supabase\.co|eyJ[\w-]{10,}/]]) if (re.test(out)) throw new Error('dado que não pode entrar no mapa: ' + nome);
fs.writeFileSync(path.join(__dirname, 'mapa-paineis.html'), out);
console.log('ok', out.length, 'bytes,', TOTAL, 'folhas');

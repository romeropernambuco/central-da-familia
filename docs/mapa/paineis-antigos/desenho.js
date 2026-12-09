// Funções de desenho da folha de conexões (nó, seta com verbo, data, ponto, texto). Não têm nada de um projeto específico.
const P = {}; // só usado por pessoa(), que é do exemplo do Método; em mapa novo, desenhe o círculo como no exemplo-sistema
const TINTA = '#161513', PAPEL = '#f1ede6', CARTAO = '#fbf9f4', VERM = '#e2432a', LINHA = '#cfc8bb';

function folha(id) {
  const svg = [], html = [];
  const f = n => Math.round(n * 10) / 10;
  // caminho com cantos arredondados passando pelos pontos
  function d(pts, r = 7) {
    let s = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
      const rr = Math.min(r, l1 / 2, l2 / 2);
      const ax = x1 - (x1 - x0) / l1 * rr, ay = y1 - (y1 - y0) / l1 * rr;
      const bx = x1 + (x2 - x1) / l2 * rr, by = y1 + (y2 - y1) / l2 * rr;
      s += ` L${f(ax)} ${f(ay)} Q${f(x1)} ${f(y1)} ${f(bx)} ${f(by)}`;
    }
    const z = pts[pts.length - 1];
    return s + ` L${f(z[0])} ${f(z[1])}`;
  }
  const formas = {
    ret: (x, y, w, h, r = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"`,
    passo: (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12"`,
    dinheiro: (x, y, w, h, c = 9) => `<path d="M${x + c} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h - c}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h - c}V${y + c}Z"`,
    trava: (x, y, w, h, c = 14) => `<path d="M${x + c} ${y}H${x + w - c}L${x + w} ${y + h / 2}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h / 2}Z"`,
    elipse: (x, y, w, h) => `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"`,
  };
  const api = {
    svg, html,
    no(o) {
      const { forma = 'ret', x, y, w, h, fill = CARTAO, stroke = TINTA, sw = 1.5, dash, cls = '', t, pad } = o;
      svg.push(`${formas[forma](x, y, w, h)} fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`);
      html.push(`<div class="n ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px${pad ? `;padding:${pad}` : ''}">${t}</div>`);
    },
    // data ou fase: folha de calendário, com a faixa preta em cima
    data(o) {
      const { x, y, w, h, faixa, t, cor = TINTA } = o;
      svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${CARTAO}" stroke="${cor}" stroke-width="1.5"/>`);
      svg.push(`<path d="M${x} ${y + 17}V${y + 3}Q${x} ${y} ${x + 3} ${y}H${x + w - 3}Q${x + w} ${y} ${x + w} ${y + 3}V${y + 17}Z" fill="${cor}"/>`);
      svg.push(`<circle cx="${x + 10}" cy="${y + 8.5}" r="2" fill="${PAPEL}"/><circle cx="${x + w - 10}" cy="${y + 8.5}" r="2" fill="${PAPEL}"/>`);
      html.push(`<div class="n fx" style="left:${x}px;top:${y}px;width:${w}px;height:17px">${faixa}</div>`);
      html.push(`<div class="n" style="left:${x}px;top:${y + 17}px;width:${w}px;height:${h - 17}px">${t}</div>`);
    },
    pessoa(o) {
      const { id, x, y, r, cheio, nome } = o; const p = P[id];
      svg.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${cheio ? TINTA : CARTAO}" stroke="${TINTA}" stroke-width="${cheio ? 0 : 1.5}"/>`);
      html.push(`<div class="n pes${cheio ? ' br' : ''}" style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px"><b${r > 34 ? ' class="g"' : ''}>${nome || p.nome}</b><i>${p.tarefasPorAula}</i></div>`);
    },
    // legenda de papel da pessoa (fora do círculo)
    papel(x, y, txt, al = 'c') { html.push(`<div class="c ${al}" style="left:${x}px;top:${y}px">${txt}</div>`); },
    seta(pts, rot, o = {}) {
      const { lx, ly, al = '', tr, cor = TINTA, semPonta, r = 7, cls = '' } = o;
      svg.push(`<path d="${d(pts, r)}" fill="none" stroke="${cor}" stroke-width="1.4"${tr ? ' stroke-dasharray="4 4"' : ''}${semPonta ? '' : ` marker-end="url(#p${id}${cor === VERM ? 'v' : ''})"`}/>`);
      if (rot) {
        let X = lx, Y = ly;
        if (X == null) { // meio do trecho mais comprido
          let best = 0, k = 0;
          for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (L > best) { best = L; k = i; } }
          X = (pts[k][0] + pts[k + 1][0]) / 2; Y = (pts[k][1] + pts[k + 1][1]) / 2;
        }
        html.push(`<div class="v ${al} ${cls}" style="left:${f(X)}px;top:${f(Y)}px">${rot}</div>`);
      }
    },
    ponto(x, y, cor = TINTA) { svg.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="${cor}"/>`); },
    txt(cls, x, y, t, extra = '') { html.push(`<div class="${cls}" style="left:${x}px;top:${y}px;${extra}">${t}</div>`); },
    fim() {
      const defs = `<defs><marker id="p${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse"><path d="M0 0.8L10 5L0 9.2Z" fill="${TINTA}"/></marker><marker id="p${id}v" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse"><path d="M0 0.8L10 5L0 9.2Z" fill="${VERM}"/></marker></defs>`;
      return `<section class="mc" id="mc-${id}">\n<svg width="1122" height="793" viewBox="0 0 1122 793" aria-hidden="true">${defs}\n${svg.join('\n')}\n</svg>\n${html.join('\n')}\n</section>`;
    },
  };
  return api;
}
module.exports = { folha, TINTA, PAPEL, CARTAO, VERM, LINHA };

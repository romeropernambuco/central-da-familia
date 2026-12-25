// Prova na tela real do seletor "De quem é o orçamento" (Meu orçamento): nenhum nome pode quebrar de linha,
// nenhum botão pode sair da tela nem ficar menor que 44 px de altura, e a página não pode rolar de lado.
// Mede com os 3 nomes do modo exemplo e com 5 nomes longos de exemplo (postos só na tela do teste),
// em 1280, 390, 375 e 320 px. Uso, com o app aberto em modo exemplo (npx vite --mode exemplo --port 5199):
//   node testes/seletor-orcamento.cjs [endereço] [pasta e prefixo das fotos]
let pw; try { pw = require('playwright') } catch { pw = require('/opt/npm-tools/node_modules/playwright') }
const { chromium } = pw;
const url = process.argv[2] || 'http://localhost:5199/#/orcamento';
const pref = process.argv[3] || '';
const NOMES = ['Ana', 'Guilherme', 'Maria Eduarda', 'Fernanda', 'Bia'];
(async () => {
  const b = await chromium.launch();
  let falhas = 0;
  for (const caso of ['3nomes', '5nomes']) for (const [w,h] of [[1280,800],[390,844],[375,812],[320,700]]) {
    const p = await b.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:2 });
    await p.goto(url, { waitUntil:'networkidle' });
    await p.waitForTimeout(1000);
    if (caso === '5nomes') await p.evaluate((NOMES) => {
      const g = document.querySelector('.pills'); const ps = [...g.querySelectorAll('.pill')];
      while (g.children.length < NOMES.length) g.appendChild(ps[1].cloneNode(true));
      [...g.querySelectorAll('.pill')].forEach((e, i) => {
        const n = e.querySelector('.pill-nome'); const t = [...n.childNodes].find(c => c.nodeType === 3); t.textContent = NOMES[i];
        const ini = e.querySelector('.rosto-inicial'); if (ini) ini.textContent = NOMES[i][0];
      });
    }, NOMES);
    const info = await p.evaluate(() => {
      const g = document.querySelector('.pills'); const r = g.getBoundingClientRect();
      return { grupo:[Math.round(r.width), Math.round(r.height)], rolagemLateral: document.documentElement.scrollWidth - innerWidth,
        pills: [...g.querySelectorAll('.pill')].map(e => { const n = e.querySelector('.pill-nome'); const t = [...n.childNodes].find(c => c.nodeType === 3);
          const rg = document.createRange(); rg.selectNodeContents(t); const linhas = rg.getClientRects().length; const er = e.getBoundingClientRect();
          return { nome: t.textContent, linhas, larg: Math.round(er.width), alt: Math.round(er.height), fonte: getComputedStyle(n).fontSize, fora: er.right > innerWidth + 1 }; }) };
    });
    const ruins = info.pills.filter(x => x.linhas > 1 || x.fora || x.alt < 44);
    if (ruins.length || info.rolagemLateral > 0) falhas++;
    console.log(caso, w, 'grupo', info.grupo.join('x'), 'rolagem', info.rolagemLateral, '|', info.pills.map(x => `${x.nome}:${x.linhas}l ${x.larg}x${x.alt} ${x.fonte}`).join(' ; '), ruins.length ? ' <-- QUEBROU' : ' ok');
    const g = p.locator('.pills'); const box = await g.boundingBox();
    if (pref) await p.screenshot({ path: `${pref}-${caso}-${w}.png`, clip: { x: 0, y: Math.max(0, box.y - 70), width: w, height: Math.min(h, box.height + 330) } });
    await p.close();
  }
  await b.close(); console.log(falhas ? `FALHOU em ${falhas} casos` : 'PASSOU nos 8 casos'); process.exit(falhas ? 1 : 0);
})();

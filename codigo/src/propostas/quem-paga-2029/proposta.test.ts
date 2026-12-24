import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { PrivacidadePropostas } from '../../componentes/escritorio/privacidade'
import { folha2029 } from '../../lib/folha2029'
import { reais } from '../../lib/formato'
import { esconderValores } from '../../lib/olho'
import { DocumentoTeste, type NoTeste } from '../../telas/escritorio/numeros.dom-teste'
import { DADOS_DE_EXEMPLO, type DadosQuemPaga } from './dados'
import { Proposta, type PropsQuemPaga } from './Proposta'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
})

const texto = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    // tirar as marcas deixa um espaço antes da pontuação; a pessoa não vê esse espaço
    .replace(/ ([.,:;)])/g, '$1')
const desenhar = (props: PropsQuemPaga = {}) =>
  texto(renderToStaticMarkup(createElement(Proposta, { papel: 'casal', ...props })))
const VALOR_EM_REAIS = /R\$\s*\d/
// tudo o que deixa adivinhar como a família está sem ver nenhum número
const SITUACAO =
  /faltam|sobram|falta dinheiro|apertado|pior|vermelho.{0,3}neste|ainda fecha|depende demais|só até|cai: dia|Vence: dia|nenhuma das|\d+ dos 12/i
const NOMES = [
  ...DADOS_DE_EXEMPLO.fichas.flatMap(f => [f.nome, ...(f.dono ? [f.dono] : [])]),
  ...DADOS_DE_EXEMPLO.contas.map(c => c.nome),
]

async function montar(props: PropsQuemPaga = {}) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const caixa = doc.createElement('div')
  doc.body.appendChild(caixa)
  const root = createRoot(caixa as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(Proposta, { papel: 'casal', ...props })))
  const botaoDoMes = (mes: string): NoTeste => caixa.buscar(n => n.getAttribute('data-mes') === mes)[0]
  const tocar = (mes: string) => act(async () => botaoDoMes(mes).click())
  const lido = () => texto(caixa.textContent)
  return { caixa, botaoDoMes, tocar, lido }
}

it.each(['escuro', 'claro'] as const)('desenha a tela inteira no tema %s, com os seis blocos', tema => {
  const html = renderToStaticMarkup(createElement(Proposta, { tema, papel: 'casal' }))
  expect(html).toContain(`data-tema="${tema}"`)
  expect(html.match(/<h1[ >]/g)).toHaveLength(1)
  expect(html.match(/<h2[ >]/g)).toHaveLength(5)
  expect(html).not.toContain('<table')
  const lido = texto(html)
  expect(lido).toContain('Quem paga a família em 2029?')
  expect(lido).toContain('Exemplo')
  for (const nome of NOMES) expect(lido).toContain(nome)
})

it('a resposta do topo repete os números da folha, sem conta própria', () => {
  const folha = folha2029(DADOS_DE_EXEMPLO)
  const janeiro = folha.meses[0]
  const lido = desenhar()
  expect(lido).toContain(`Em janeiro entram ${texto(reais(janeiro.totalCerto / 100))} certos`)
  expect(lido).toContain(`precisa de ${texto(reais(janeiro.gasto / 100))} por mês`)
  expect(lido).toContain(`Em ${folha.mesesQueFaltam} dos 12 meses falta dinheiro`)
  expect(lido).toContain(`No ano, faltam ${texto(reais(folha.faltaNoAno / 100))}`)
})

it.each([
  ['pedido de quem chama', () => desenhar({ esconder: true })],
  [
    'olho do app',
    () => {
      esconderValores(true)
      return desenhar()
    },
  ],
  [
    'olho da casca do laboratório',
    () =>
      texto(
        renderToStaticMarkup(
          createElement(PrivacidadePropostas.Provider, { value: true }, createElement(Proposta, { papel: 'casal' })),
        ),
      ),
  ],
])('olho fechado (%s): nenhum valor em reais, nenhum percentual e nenhum nome aparece', (_de, fechar) => {
  expect(desenhar()).toMatch(VALOR_EM_REAIS)
  const lido = fechar()
  expect(lido).not.toMatch(VALOR_EM_REAIS)
  // o limite sugerido é uma regra, não um número da família: sai da frente antes de procurar percentual
  expect(lido.replace(/O limite de \d+%/, '')).not.toMatch(/\d%/)
  for (const nome of NOMES) expect(lido).not.toContain(nome)
  expect(lido).toContain('Quem paga a família em 2029?')
})

it('olho fechado continua escondendo depois de abrir o dia a dia de um mês', async () => {
  const tela = await montar({ esconder: true })
  await tela.tocar('2029-09')
  expect(tela.lido()).toContain('Dia 5: saem')
  expect(tela.lido()).not.toMatch(VALOR_EM_REAIS)
  expect(tela.lido()).not.toMatch(SITUACAO)
  expect(tela.caixa.buscar(n => n.getAttribute('data-pior') !== null)).toHaveLength(0)
})

it('olho fechado não conta a situação: nem palavra, nem cor, nem selo, nem dia', () => {
  const aberto = renderToStaticMarkup(createElement(Proposta, { papel: 'casal' }))
  expect(texto(aberto)).toMatch(SITUACAO)
  expect(aberto).toContain('qp-risco')
  expect(aberto).toContain('data-apertado')
  const fechado = renderToStaticMarkup(createElement(Proposta, { papel: 'casal', esconder: true }))
  expect(texto(fechado)).not.toMatch(SITUACAO)
  expect(fechado).not.toContain('qp-risco')
  expect(fechado).not.toContain('data-apertado')
  // os 12 meses continuam à vista, cada um com o mesmo texto neutro
  expect(fechado.match(/data-mes=/g)).toHaveLength(12)
  expect(texto(fechado).match(/resultado •/g)!.length).toBeGreaterThanOrEqual(12)
})

it('fonte sem valor mostra "falta informar" e nunca R$ 0', () => {
  const html = renderToStaticMarkup(createElement(Proposta, { papel: 'casal' }))
  const cartao = html.split('<li class="qp-cartao">').find(parte => parte.includes('>Energia solar<'))!
  const lido = texto(cartao)
  expect(lido).toContain('Limpo por mês: falta informar')
  expect(lido).toContain('De quem é: falta informar')
  expect(lido).toContain('Dia em que cai: falta informar')
  expect(texto(html)).not.toMatch(/R\$\s*0(?![\d.,])/)
  expect(texto(html)).not.toMatch(/(?<![\d,.])0%/)
})

it('fonte incerta fica separada, com o aviso de que não entra na conta', () => {
  const lido = desenhar()
  const [certas, incertas] = lido.split('Ainda não são certas')
  expect(incertas).toContain('não entram na conta de 2029')
  expect(incertas.split('De quem depende o mês')[0]).toContain('Dinheiro emprestado a um amigo')
  expect(certas.split('De onde vem')[1]).not.toContain('Dinheiro emprestado a um amigo')
})

it('imposto aparece sempre como estimativa, a conferir com o contador', () => {
  expect(desenhar()).toContain('Imposto: estimativa, conferir com o contador.')
})

it('tocar num mês abre o dia a dia dele, com o pior dia e quanto precisa ter no dia 1º', async () => {
  const folha = folha2029(DADOS_DE_EXEMPLO)
  const setembro = folha.meses[8]
  const tela = await montar()
  expect(tela.botaoDoMes('2029-09').tagName).toBe('BUTTON')
  expect(tela.botaoDoMes('2029-09').getAttribute('aria-expanded')).toBe('false')
  expect(tela.lido()).not.toContain('O pior momento é o dia')

  await tela.tocar('2029-09')
  expect(tela.botaoDoMes('2029-09').getAttribute('aria-expanded')).toBe('true')
  expect(tela.lido()).toContain(`O pior momento é o dia ${setembro.piorDia.dia}`)
  expect(setembro.precisaNoDia1).toBeGreaterThan(0)
  expect(tela.lido()).toContain(`Precisa ter ${texto(reais(setembro.precisaNoDia1 / 100))} no dia 1º`)
  expect(tela.caixa.buscar(n => n.getAttribute('class') === 'qp-dias')[0].childNodes).toHaveLength(setembro.dias)

  // abrir outro mês fecha o primeiro; tocar de novo fecha
  await tela.tocar('2029-01')
  expect(tela.botaoDoMes('2029-09').getAttribute('aria-expanded')).toBe('false')
  expect(tela.botaoDoMes('2029-01').getAttribute('aria-expanded')).toBe('true')
  await tela.tocar('2029-01')
  expect(tela.lido()).not.toContain('O pior momento é o dia')
})

it('o mês mais apertado vem marcado por escrito, não só pela cor', async () => {
  const folha = folha2029(DADOS_DE_EXEMPLO)
  const tela = await montar()
  const marcados = tela.caixa.buscar(n => n.tagName === 'BUTTON' && n.textContent.includes('Mês mais apertado'))
  expect(marcados.map(n => n.getAttribute('data-mes'))).toEqual([folha.mesMaisApertado.mes])
})

it('conta que nenhuma renda certa cobre mostra quanto falta', () => {
  const dados: DadosQuemPaga = {
    ...DADOS_DE_EXEMPLO,
    fichas: DADOS_DE_EXEMPLO.fichas.filter(f => f.tipo === 'aluguel'),
  }
  const folha = folha2029(dados)
  const apertado = folha.meses.find(mes => mes.mes === folha.mesMaisApertado.mes)!
  const descobertas = apertado.quemPagaCadaConta.filter(conta => conta.falta > 0)
  expect(descobertas.length).toBeGreaterThan(0)
  const lido = desenhar({ dados })
  expect(lido.split('nenhuma renda certa cobre')).toHaveLength(descobertas.length + 1)
  expect(lido).toContain(`Faltam ${texto(reais(descobertas[0].falta / 100))}: nenhuma renda certa cobre.`)
  expect(lido).toContain('Regra usada, a confirmar:')
})

it('sem fonte e sem conta: avisa o que falta, sem inventar número', () => {
  const lido = desenhar({ dados: { fichas: [], contas: [], gastoMes: 0, caixaInicial: 0 } })
  expect(lido).toContain('Falta informar as fontes de renda.')
  expect(lido).toContain('Falta informar as contas fixas.')
  expect(lido).toContain('Ainda não dá para responder.')
  expect(lido).not.toMatch(VALOR_EM_REAIS)
})

it('quem não é do casal não recebe valor nem nome', () => {
  const lido = desenhar({ papel: 'equipe' })
  expect(lido).toContain('Esta tela é só do casal.')
  expect(lido).not.toMatch(VALOR_EM_REAIS)
  for (const nome of NOMES) expect(lido).not.toContain(nome)
})

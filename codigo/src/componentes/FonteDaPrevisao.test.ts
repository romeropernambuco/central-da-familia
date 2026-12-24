import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiExemplo } from '../api/exemplo'
import type { Api } from '../api/tipos'
import { ContextoApp, type Ctx } from '../app/contexto'
import { esquecerPrevisao } from '../app/usePrevisaoDaCaixa'
import { partesDinheiro } from '../lib/formato'
import { futuro, type FuturoEntrada } from '../lib/futuro'
import { entradaDoCenario } from '../lib/futuroReceitas'
import { limparLeituras } from '../lib/invalidacao'
import { esconderValores } from '../lib/olho'
import { ligarCaixa } from '../lib/previsaoDaCaixa'
import { lerProjecaoCrua } from '../lib/projecao'
import { numerosRumo2029 } from '../lib/rumo2029'
import { DocumentoTeste, NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { Inicio } from '../telas/inicio/Inicio'
import { CenariosReceitas } from './CenariosReceitas'
import { RumoA2029 } from './RumoA2029'

const falso = vi.hoisted(() => ({ ler: vi.fn(), ligada: true }))
vi.mock('../api/caixa', async original => ({
  ...(await original<typeof import('../api/caixa')>()),
  lerProjecao: falso.ler,
  caixaLigada: () => falso.ligada,
}))
const { ErroCaixaSemPermissao, ErroCaixaSemSessao } = await import('../api/caixa')
const { ErroRede } = await import('../api/erros')

const CONVITE = 'Entrar na Caixa para usar a previsão real'
const FONTE = 'Previsão da Caixa da Família, de 09/11'
const roots: Root[] = []
/** de onde sai o gasto de 2029: informado, só a soma dos limites ou nada */
let gasto: 'informado' | 'limites' | 'nenhum' = 'informado'
beforeEach(() => {
  falso.ler.mockReset()
  falso.ligada = true
  gasto = 'informado'
  esquecerPrevisao()
})
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
})

// Valores inventados e fáceis de achar no texto.
const entrada = (): FuturoEntrada => ({
  hoje: '2026-11-16',
  saldo_caixa: 12_345_600,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [],
  imoveis: [],
  parametros: {
    mes_base: '2026-11',
    virada: '2029-01',
    gasto_2029_hoje: { informado: 300_000, limites: 100_000, nenhum: 0 }[gasto],
    renda_certa_2029: 0,
    margem: '0.1',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.1', 2028: '0.09' },
    ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
    aliq_proj: '0.225',
    aliq_aluguel: '0.275',
    piso_meses: 6,
    teto_mes: 100_000,
    mes_reajuste: 1,
  },
})
const projecao = () =>
  lerProjecaoCrua({
    gerado_em: '2026-11-09T11:00:00Z',
    taxa_mes: 0.01,
    meses: Array.from({ length: 27 }, (_, ordem) => ({
      ordem,
      previsto_entra: 30000,
      previsto_sai: 24000,
      previsto_fica: 20000 * (ordem + 1) + 321,
    })),
  })
const pronta = () => ({
  entrada: entrada(),
  confirmar: gasto === 'informado' ? [] : ['gasto por mês em 2029 (por ora, o limite)'],
})
function esperado(ligada: boolean) {
  const e = entradaDoCenario(ligarCaixa(pronta(), ligada ? projecao() : null).ent, 'garantido')!
  const p = partesDinheiro(Math.abs(numerosRumo2029(futuro(e), e).falta_com_margem!) / 100)
  return `${p.inteiro}${p.cents || ''}`
}

async function montar(papel = 'casal', oculto = false) {
  esconderValores(oculto)
  const doc = new DocumentoTeste()
  Object.assign(NoTeste.prototype, { focus() {}, closest: () => null, querySelectorAll: () => [] })
  vi.stubGlobal('document', doc)
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), { document: doc, HTMLElement: NoTeste, HTMLIFrameElement: class {} }),
  )
  vi.stubGlobal('addEventListener', window.addEventListener.bind(window))
  vi.stubGlobal('removeEventListener', window.removeEventListener.bind(window))
  vi.stubGlobal('Element', NoTeste)
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  const guardou = vi.fn()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: guardou })
  vi.stubGlobal('location', { hash: '#/planejamento', search: '', pathname: '/' })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const salvarConfig = vi.fn(async () => {})
  const api = {
    ...apiExemplo,
    modo: 'real',
    config: vi.fn(async (_f, _k, padrao) => padrao),
    salvarConfig,
    futuroEntradas: vi.fn(async () => pronta()),
    membros: async () => [],
    numerosSemana: async () => [],
    lancamentos: async () => [],
  } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel, nome: 'Teste' },
    resumo: await apiExemplo.resumoHoje('familia-ficticia'),
    versao: 0,
    oculto,
    toast() {},
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) =>
      f().then(
        () => true,
        () => false,
      ),
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const telas = [
    createElement(RumoA2029, { resistencia: true, mesa: true }),
    ...(papel === 'casal' ? [createElement(CenariosReceitas, { fontes: {}, controle: {}, revisao: 0 })] : []),
    createElement(Inicio),
  ].map((el, i) => createElement('div', { key: i, 'data-frente': String(i) }, el))
  await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, telas)))
  const frentes = () => telas.map((_, i) => box.buscar(x => x.getAttribute('data-frente') === String(i))[0].textContent)
  const caminhos = () => box.buscar(x => !!x.getAttribute('href')).map(x => x.getAttribute('href'))
  return { frentes, caminhos, tudo: () => box.textContent.replace(/\s/g, ' '), api, guardou, salvarConfig }
}

it('com a Caixa: Planejamento, cenários e Início mostram o mesmo número, com fonte e data, numa leitura só', async () => {
  falso.ler.mockImplementation(async () => projecao())
  const t = await montar()
  expect(esperado(true)).not.toBe(esperado(false))
  for (const texto of t.frentes()) {
    expect(texto).toContain(esperado(true))
    expect(texto).not.toContain(esperado(false))
    expect(texto).toContain(FONTE)
    expect(texto).not.toContain(CONVITE)
  }
  expect(falso.ler).toHaveBeenCalledTimes(1)
})

it('guardado diferente: aparecem o da Central, o da Caixa e a diferença', async () => {
  falso.ler.mockImplementation(async () => projecao())
  const texto = (await montar()).frentes()[0].replace(/\s/g, '')
  expect(texto).toContain('GuardadohojenaCentral:R$123.456')
  expect(texto).toContain('R$40.321')
  expect(texto).toContain('DiferençadeR$83.135')
})

it.each([
  ['sem login', () => new ErroCaixaSemSessao(), CONVITE],
  ['sem permissão', () => new ErroCaixaSemPermissao(), 'Seu acesso da Caixa não vê a previsão'],
  ['fora do ar', () => new ErroRede('sem rede'), 'A Caixa não respondeu agora'],
])('%s: a conta de hoje continua, com um aviso curto', async (_nome, erro, aviso) => {
  falso.ler.mockImplementation(async () => {
    throw erro()
  })
  const t = await montar()
  for (const texto of t.frentes()) {
    expect(texto).toContain(esperado(false))
    expect(texto).toContain(aviso)
    expect(texto).not.toContain('Previsão da Caixa da Família')
  }
})

it('build sem o endereço da Caixa: não lê, não convida e nada muda', async () => {
  falso.ligada = false
  const t = await montar()
  expect(falso.ler).not.toHaveBeenCalled()
  expect(t.tudo()).not.toMatch(/Caixa da Família|Entrar na Caixa/)
  expect(t.frentes()[0]).toContain(esperado(false))
})

it('enquanto lê, a conta de hoje fica na tela', async () => {
  let soltar = (_: ReturnType<typeof projecao>) => {}
  falso.ler.mockImplementation(() => new Promise(r => (soltar = r)))
  const t = await montar()
  expect(t.frentes()[0]).toContain(esperado(false))
  expect(t.frentes()[0]).toContain('Buscando a previsão da Caixa')
  await act(async () => soltar(projecao()))
  expect(t.frentes()[0]).toContain(esperado(true))
})

it.each(['pessoa', 'equipe'])('%s: nunca dispara a leitura nem vê convite ou fonte', async papel => {
  falso.ler.mockImplementation(async () => projecao())
  const t = await montar(papel)
  expect(falso.ler).not.toHaveBeenCalled()
  expect(t.tudo()).not.toMatch(/Previsão da Caixa|Entrar na Caixa/)
})

it('olho fechado: nenhum valor da Caixa nem da Central aparece', async () => {
  falso.ler.mockImplementation(async () => projecao())
  const texto = (await montar('casal', true)).tudo()
  for (const valor of [esperado(true), esperado(false), '123.456', '40.321', '83.135'])
    expect(texto).not.toContain(valor)
  expect(texto).not.toMatch(/a menos|a mais/)
  expect(texto).toContain(FONTE)
})

it('a previsão não é gravada em lugar nenhum e some ao trocar de sessão ou de família', async () => {
  falso.ler.mockImplementation(async () => projecao())
  const t = await montar()
  // o Início grava só a preferência do escritório; nada da previsão
  expect(JSON.stringify(t.guardou.mock.calls)).not.toMatch(/caixa|previs|40321|2026-11-09/i)
  expect(t.salvarConfig).not.toHaveBeenCalled()
  falso.ler.mockImplementation(async () => {
    throw new ErroCaixaSemSessao()
  })
  await act(async () => limparLeituras(t.api))
  expect(t.frentes()[0]).not.toContain(FONTE)
  expect(t.frentes()[0]).toContain(CONVITE)
})

const AVISO = 'Falta informar o gasto de 2029. Por enquanto a conta usa a soma dos limites.'
const BLOCOS = ['Testar 2029', 'Quais decisões fecham 2029?']

it('sem o gasto de 2029: os blocos e o número do Início continuam, com o aviso e o caminho para informar', async () => {
  gasto = 'limites'
  falso.ler.mockImplementation(async () => projecao())
  const t = await montar()
  const [planejamento, cenarios, inicio] = t.frentes()
  for (const texto of [planejamento, cenarios, inicio]) {
    expect(texto).toContain(AVISO)
    expect(texto).toContain('Informar o gasto')
    expect(texto).toContain(esperado(true))
  }
  // a trilha do Início segue com a porcentagem da meta, e não com "Ainda sem dado"
  expect(inicio).toMatch(/Você está aqui\d+,\d%/)
  for (const bloco of BLOCOS) expect(planejamento).toContain(bloco)
  expect(planejamento).not.toContain('Gasto necessário falta informar')
  expect(t.caminhos()).toContain('#/planejamento?secao=objetivo')
})

it('sem gasto e sem limite nenhum: os blocos ficam no lugar, com o título e o que falta', async () => {
  gasto = 'nenhum'
  falso.ler.mockImplementation(async () => projecao())
  const planejamento = (await montar()).frentes()[0]
  for (const bloco of BLOCOS) expect(planejamento).toContain(bloco + 'Falta informar o gasto de 2029.')
  expect(planejamento).toContain('Gasto necessário falta informar')
  expect(planejamento).not.toContain('soma dos limites')
})

it('gasto informado: nenhum aviso de gasto', async () => {
  falso.ler.mockImplementation(async () => projecao())
  expect((await montar()).tudo()).not.toContain('Falta informar o gasto')
})

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { apiExemplo } from '../api/exemplo'
import type { Api } from '../api/tipos'
import { ContextoApp, type Ctx } from '../app/contexto'
import { esconderValores } from '../lib/olho'
import { DocumentoTeste, type NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { DinheiroAplicado } from './DinheiroAplicado'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Família inventada, em 23/12/2026.
const app = (id: string, nome: string, mais: object = {}) => ({
  id,
  nome,
  banco: 'Banco',
  tipo: 'cdb',
  pct_cdi: 100,
  saldo: 10000,
  liquidez: 'diaria',
  vence_em: null,
  ir_faixa: 22.5,
  ...mais,
})
const APLICACOES = [
  app('cofre', 'Cofrinho'),
  app('branco', 'Fundo sem taxa', { pct_cdi: 0 }),
  app('preso', 'Dinheiro preso', { liquidez: 'vencimento', vence_em: '2027-06-01' }),
]
const propsDe = (no: NoTeste) =>
  Object.entries(no).find(([k]) => k.startsWith('__reactProps'))![1] as Record<string, (e: object) => void>

async function montar(op: { config?: Record<string, unknown>; api?: Partial<Api>; ctx?: Partial<Ctx> } = {}) {
  vi.useFakeTimers({ now: new Date('2026-12-23T15:00:00Z'), toFake: ['Date'] })
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('location', { hash: '#/carteira', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const config: Record<string, unknown> = { ...op.config }
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => {
    config[k] = v
  })
  const guardadoHoje = vi.fn(async () => ({ total: 30000, cdi_usado: { pct_ano: 13.65 }, aplicacoes: APLICACOES }))
  const api = {
    ...apiExemplo,
    config: async (_f: string, k: string, padrao: unknown) => config[k] ?? padrao,
    salvarConfig,
    guardadoHoje,
    saldosConta: async () => [],
    membros: async () => [
      { id: 'm', nome: 'Ana', papel: 'casal' },
      { id: 'n', nome: 'Bruno', papel: 'casal' },
      { id: 'b', nome: 'Bia', papel: 'equipe' },
    ],
    ...op.api,
  } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Ana', papel: 'casal', nome: 'Teste' },
    resumo: {},
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) =>
      f().then(
        () => true,
        () => false,
      ),
    ...op.ctx,
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const desenhar = async (oculto: boolean) => {
    esconderValores(oculto)
    const value = { ...ctx, oculto }
    await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(DinheiroAplicado))))
    await act(async () => new Promise(r => setTimeout(r, 120)))
  }
  await desenhar(!!ctx.oculto)
  const botoes = (nome: string) => box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === nome)
  const clicar = async (nome: string, qual = 0) => {
    await act(async () => botoes(nome)[qual].click())
    await act(async () => {})
  }
  const mudar = async (teste: (n: NoTeste) => boolean, value: string) => {
    await act(async () => propsDe(box.buscar(teste)[0]).onChange({ target: { value } }))
  }
  const rotulo = (r: string) => (n: NoTeste) => n.getAttribute('aria-label') === r
  const id = (i: string) => (n: NoTeste) => n.getAttribute('id') === i
  const selects = () => box.buscar(n => n.tagName === 'SELECT')
  return {
    box,
    config,
    salvarConfig,
    guardadoHoje,
    desenhar,
    clicar,
    botoes,
    texto: () => box.textContent.replace(/\s+/g, ' '),
    tirar: (v: string) => mudar(rotulo('Quanto vai tirar'), v),
    de: (v: string) => mudar(n => n === selects()[0], v),
    digitarTaxa: (qual: string, v: string) => mudar(id(`taxa-${qual}`), v),
    enviar: async () => {
      await act(async () => propsDe(box.buscar(n => n.tagName === 'FORM')[0]).onSubmit({ preventDefault() {} }))
      await act(async () => {})
    },
    outro: async (nome: string, taxa: string, prazo = 'ano1') => {
      await clicar('Outro investimento')
      await mudar(n => n.getAttribute('placeholder') === 'Ex.: CDB de outro banco', nome)
      await mudar(id('aplicadoTaxa'), taxa)
      await mudar(n => n === selects().at(-1), prazo)
    },
  }
}

it('mostra quanto cada um rende, pede a taxa que falta e nunca mostra 0% nem "parado"', async () => {
  const a = await montar()
  expect(a.texto()).toMatch(/R\$ ?20\.000 rendem cerca de R\$ ?[\d.,]+ por mês/)
  expect(a.texto()).toMatch(/Falta informar quanto rendem outros R\$ ?10\.000/)
  expect(a.texto()).toContain('Só sai em 01/06/2027')
  expect(a.texto()).not.toMatch(/\b0%|parado|falta escolher/i)
})

it('informar a taxa guarda só a taxa, e Desfazer volta a faltar', async () => {
  const a = await montar()
  await a.digitarTaxa('branco', '95')
  await a.enviar()
  expect(a.config.dinheiro_aplicado).toEqual({ taxas: { branco: { pct: 95, em: '2026-12-23' } }, entendi: {} })
  expect(a.texto()).toContain('95% da taxa dos bancos')
  expect(a.texto()).not.toContain('Falta informar quanto rendem')
  await a.clicar('Desfazer')
  expect(a.config.dinheiro_aplicado).toEqual({ taxas: {}, entendi: {} })
  expect(a.texto()).toContain('Falta informar quanto rendem')
})

it('zero só vale depois de confirmado', async () => {
  const a = await montar()
  await a.digitarTaxa('branco', '0')
  await a.enviar()
  expect(a.salvarConfig).not.toHaveBeenCalled()
  await a.clicar('Sim, não rende')
  expect(a.texto()).toContain('Não rende, vocês confirmaram')
})

it('Entendi marca só quem está usando, e dá para desfazer; quem ajuda na casa não aparece', async () => {
  const a = await montar({ config: { dinheiro_aplicado: { entendi: { n: '2026-12-22' } } } })
  expect(a.texto()).toContain('Falta Ana ler')
  expect(a.texto()).toContain('Bruno leu em')
  expect(a.texto()).not.toContain('Bia')
  await a.clicar('Entendi')
  expect(a.config.dinheiro_aplicado).toMatchObject({ entendi: { m: '2026-12-23', n: '2026-12-22' } })
  await a.clicar('Desfazer')
  expect(a.config.dinheiro_aplicado).toMatchObject({ entendi: { n: '2026-12-22' } })
  expect(a.texto()).toContain('Falta Ana ler')
})

it('toda retirada avisa, até a menor: quanto deixa de render e 2029', async () => {
  const a = await montar()
  for (const v of ['10', '9000']) {
    await a.tirar(v)
    expect(a.texto()).toMatch(/deixa de render (menos de )?R\$ ?\d+ por mês/)
    expect(a.texto()).toMatch(/2029 perde (menos de )?R\$ ?\d+ por mês/)
  }
  await a.de('branco')
  expect(a.texto()).toContain('Falta informar quanto este dinheiro rende.')
  expect(a.texto()).toMatch(/2029 perde R\$ ?\d+ por mês/)
  expect(a.salvarConfig).not.toHaveBeenCalled()
})

it('não promete o que não dá: mais do que tem, ou dinheiro preso', async () => {
  const a = await montar()
  await a.tirar('12000')
  expect(a.texto()).toMatch(/Ali só tem R\$ ?10\.000.*Faltariam R\$ ?2\.000/)
  await a.de('preso')
  expect(a.texto()).toContain('Este dinheiro só sai em 01/06/2027.')
})

it('outro investimento: exige as respostas, avisa enquanto falta e compara o pior e o melhor', async () => {
  const a = await montar()
  await a.tirar('5000')
  await a.outro('', '')
  expect(a.texto()).toMatch(/deixa de render/)
  expect(a.texto()).toMatch(/falta responder:.*qual é o investimento.*quanto espera render.*se o rendimento é certo/)
  await a.outro('CDB novo', '80')
  await a.clicar('É certo, está no contrato')
  expect(a.texto()).toMatch(/O outro rende menos: R\$ ?[\d.,]+ a menos em 1 ano/)
  expect(a.texto()).toContain('só sai se render mais do que hoje')
  // R$ 118 a menos por ano viram centavos por mês em 2029: a tela não arredonda para zero nem exagera
  expect(a.texto()).toContain('Em 2029 quase não muda')
  await a.outro('CDB novo', '5')
  expect(a.texto()).toMatch(/2029 perde R\$ ?\d+ por mês/)
  await a.outro('CDB novo', '300')
  expect(a.texto()).toMatch(/O outro rende mais: R\$ ?[\d.,]+ a mais em 1 ano/)
  expect(a.texto()).toMatch(/2029 ganha/)
  await a.clicar('É só esperado')
  expect(a.texto()).toContain('O outro pode render mais, mas não é certo')
  expect(a.texto()).toContain('não é recomendação')
  await a.outro('CDB novo', '130', 'anos3')
  expect(a.texto()).toContain('fica preso até depois do começo de 2029')
})

it('olho fechado → aberto → fechado: fica a regra, sem número, nome ou campo', async () => {
  const a = await montar({ ctx: { oculto: true } })
  const fechado = () => {
    expect(a.texto()).toContain('Valores escondidos.')
    expect(a.texto()).toContain('Só sai o que for gasto extra do mês')
    expect(a.texto()).not.toMatch(/\d|Cofrinho|Fundo|Ana|Bruno/)
    expect(a.box.buscar(n => ['INPUT', 'SELECT', 'BUTTON'].includes(n.tagName))).toHaveLength(0)
  }
  fechado()
  expect(a.guardadoHoje).not.toHaveBeenCalled()
  await a.desenhar(false)
  expect(a.texto()).toContain('Cofrinho')
  await a.desenhar(true)
  fechado()
})

it('quem não é do casal não vê nem busca nada', async () => {
  for (const papel of ['pessoa', 'equipe'] as const) {
    const a = await montar({ ctx: { familia: { id: 'f', papel } as Ctx['familia'] } })
    expect(a.box.textContent).toBe('')
    expect(a.guardadoHoje).not.toHaveBeenCalled()
  }
})

it('se não salvou ou não leu, avisa e não finge que deu certo', async () => {
  const falha = async () => {
    throw new Error('sem rede')
  }
  const a = await montar({ api: { salvarConfig: falha } })
  await a.clicar('Entendi')
  expect(a.texto()).toContain('Não foi possível salvar')
  expect(a.texto()).toContain('Falta Ana ler')
  const b = await montar({ api: { guardadoHoje: falha } })
  expect(b.texto()).toContain('Tentar de novo')
  expect(b.texto()).not.toMatch(/R\$/)
})

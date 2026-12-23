import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../../app/contexto'
import type { Api } from '../../api/tipos'
import { apiExemplo } from '../../api/exemplo'
import { esconderValores } from '../../lib/olho'
import { DocumentoTeste, type NoTeste } from '../escritorio/numeros.dom-teste'
import { MapaCarteira } from './MapaCarteira'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Família inventada, em 23/12/2026.
const aplicacao = (saldo: number, liquidez: 'diaria' | 'vencimento', vence_em: string | null = null) => ({
  id: `${saldo}`,
  saldo,
  liquidez,
  vence_em,
})
const CONFIG: Record<string, unknown> = { reserva_emergencia: { meses: 6, custoMes: 10000 } }

async function montar(op: { config?: Record<string, unknown>; api?: Partial<Api>; ctx?: Partial<Ctx> } = {}) {
  vi.useFakeTimers({ now: new Date('2026-12-23T15:00:00Z'), toFake: ['Date'] })
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('location', { hash: '#/carteira', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const config = { ...CONFIG, ...op.config }
  const guardadoHoje = vi.fn(async () => ({
    aplicacoes: [aplicacao(45000, 'diaria'), aplicacao(80000, 'vencimento', '2027-06-10')],
  }))
  const api = {
    ...apiExemplo,
    config: async (_f: string, k: string, padrao: unknown) => config[k] ?? padrao,
    guardadoHoje,
    ...op.api,
  } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    resumo: null,
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async () => true,
    ...op.ctx,
  } as unknown as Ctx
  esconderValores(!!ctx.oculto)
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, createElement(MapaCarteira))))
  const bloco = (nome: string): NoTeste => box.buscar(n => n.getAttribute('data-bloco') === `mapa-${nome}`)[0]
  const texto = (nome: string) => bloco(nome).textContent.replace(/\s+/g, ' ')
  return { box, bloco, texto, guardadoHoje }
}

it('reserva: diz quantos meses aguenta e quanto falta, e a travada não conta', async () => {
  const a = await montar()
  expect(a.texto('reserva')).toContain('A reserva aguenta 4,5 de 6 meses. Faltam R$15.000.')
  expect(a.texto('reserva')).toContain('Travado até vencer: R$80.000')
  const barra = a.bloco('reserva').buscar(n => n.getAttribute('role') === 'img')[0]
  expect(barra.getAttribute('aria-label')).toBe('4,5 de 6 meses cobertos')
  expect(barra.buscar(n => n.tagName === 'SPAN')).toHaveLength(6)
})

it('reserva sem o custo do mês: pede para informar e não mostra zero', async () => {
  const a = await montar({ config: { reserva_emergencia: {} } })
  expect(a.texto('reserva')).toContain('Falta informar quanto custa um mês protegido')
  expect(a.texto('reserva')).not.toContain('aguenta 0')
  expect(a.bloco('reserva').buscar(n => n.getAttribute('role') === 'img')).toHaveLength(0)
})

it('reserva: se a leitura falha, avisa e oferece tentar de novo', async () => {
  const a = await montar({
    api: {
      guardadoHoje: async () => {
        throw new Error('sem rede')
      },
    },
  })
  expect(a.texto('reserva')).toContain('Não foi possível buscar')
  expect(a.texto('reserva')).toContain('Tentar de novo')
})

it('olho fechado: some valor, barra e quantidade de meses', async () => {
  const a = await montar({ ctx: { oculto: true } })
  expect(a.box.textContent).toContain('Valores escondidos')
  expect(a.box.textContent).not.toMatch(/\d/)
  expect(a.box.buscar(n => n.getAttribute('role') === 'img')).toHaveLength(0)
})

it('quem não é do casal não vê o mapa nem busca os dados', async () => {
  for (const papel of ['pessoa', 'equipe'] as const) {
    const a = await montar({ ctx: { familia: { id: 'f', papel } as Ctx['familia'] } })
    expect(a.box.textContent).toBe('')
    expect(a.guardadoHoje).not.toHaveBeenCalled()
  }
})

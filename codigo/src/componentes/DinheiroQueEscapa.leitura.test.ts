// Dinheiro que escapa: a espera das respostas guardadas e o que faz ler os gastos de novo (24/12/2026). Tudo inventado.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { recursosDaMutacao } from '../api/recursos'
import type { Lancamento } from '../api/tipos'
import { ContextoApp, type Ctx } from '../app/contexto'
import { hojeRecife, mesAnterior } from '../lib/formato'
import { invalidarDados } from '../lib/invalidacao'
import { DocumentoTeste } from '../telas/escritorio/numeros.dom-teste'
import { DinheiroQueEscapa } from './DinheiroQueEscapa'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  vi.unstubAllGlobals()
})
const MESES = [mesAnterior(hojeRecife().slice(0, 7))]
while (MESES.length < 4) MESES.push(mesAnterior(MESES[MESES.length - 1]))
const GASTOS = MESES.flatMap((m, i) =>
  [
    { id: `m${i}`, descricao: 'Supermercado', valor: i ? 2000 : 2400, data: `${m}-05` },
    ...(i ? [] : ['14', '15'].map(d => ({ id: `d${d}`, descricao: 'Dentista', valor: 350, data: `${m}-${d}` }))),
  ].map(l => ({ ...l, envelope_id: 'e', cartao_id: null, apagado_em: null, criado_em: l.data }) as Lancamento),
)

async function montar(config: () => Promise<unknown>) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const lancamentos = vi.fn(async (_f: string, mes: string) => GASTOS.filter(l => l.data.startsWith(mes)))
  const api = { config, salvarConfig: vi.fn(async () => {}), lancamentos } as unknown as Ctx['api']
  const value = {
    api,
    familia: { id: 'ficticia', membroId: 'm', papel: 'casal' },
    resumo: { envelopes: [] },
    versao: 0,
    toast() {},
    abrirLancar() {},
    tentar: async (f: () => Promise<unknown>) => (await f(), true),
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const el = createElement(DinheiroQueEscapa, { podeApagar: () => true, apagar() {}, ocupado: false })
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, el)))
  await act(async () => {})
  return {
    lancamentos,
    texto: () => box.textContent.replace(/\s+/g, ' '),
    botoes: () => box.buscar(x => x.tagName === 'BUTTON' && /Fica assim|São duas/.test(x.textContent)),
    /** o mesmo aviso que a api dá depois de cada gravação (api/protegida.ts) */
    gravou: async (acao: string, args: unknown[] = []) => {
      await act(async () => invalidarDados(api, 'ficticia', recursosDaMutacao(acao, args)))
      await act(async () => {})
    },
  }
}

it('enquanto as respostas não chegam, não cobra o que já foi decidido', async () => {
  let chegar = (_v: unknown) => {}
  const resposta = new Promise(ok => (chegar = ok))
  const a = await montar(() => resposta)
  expect(a.texto()).toContain('Buscando o que vocês já decidiram')
  expect(a.texto()).not.toMatch(/subiu|duas vezes|Pergunte/)
  await act(async () => chegar({ [`subiu:${MESES[0]}:Mercado`]: 'fica', 'dobro:d14:d15': 'duas' }))
  expect(a.texto()).toContain('Vocês já decidiram sobre o que subiu.')
  expect(a.texto()).not.toContain('Parece anotado duas vezes')
})

it('se a leitura das respostas falha, avisa e deixa os botões parados', async () => {
  const a = await montar(async () => Promise.reject(new Error('Sem internet.')))
  expect(a.texto()).toContain('Não foi possível buscar o que vocês já decidiram. Sem internet.')
  expect(a.botoes().length).toBe(2)
  expect(
    a.botoes().map(b => (b as unknown as { disabled: boolean }).disabled || b.getAttribute('disabled') !== null),
  ).toEqual([true, true])
})

it('responder não lê os gastos de novo; lançar, corrigir, apagar e restaurar leem', async () => {
  const a = await montar(async () => ({}))
  expect(a.lancamentos).toHaveBeenCalledTimes(5)
  await a.gravou('salvarConfig', ['ficticia', 'gastos_escolhas'])
  expect(a.lancamentos).toHaveBeenCalledTimes(5)
  let vezes = 5
  for (const acao of ['lancar', 'corrigirLancamento', 'apagarLancamento', 'restaurarLancamento']) {
    await a.gravou(acao)
    expect(a.lancamentos, acao).toHaveBeenCalledTimes((vezes += 5))
  }
})

it('outra configuração continua avisando quem lê gasto e plano', () => {
  expect(recursosDaMutacao('salvarConfig', ['f', 'viagens'])).toEqual(
    expect.arrayContaining(['lancamentos', 'projecao']),
  )
})

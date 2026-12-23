import { CentralDesfazer } from '../api/desfazer'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { Lancamento } from '../api/tipos'
import { ContextoApp, type Ctx } from '../app/contexto'
import { hojeRecife, mesAnterior } from '../lib/formato'
import { esconderValores } from '../lib/olho'
import { DocumentoTeste } from '../telas/escritorio/numeros.dom-teste'
import { DinheiroQueEscapa } from './DinheiroQueEscapa'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
})

// Gastos inventados nos 4 meses fechados antes de hoje.
const MESES = [mesAnterior(hojeRecife().slice(0, 7))]
while (MESES.length < 4) MESES.push(mesAnterior(MESES[MESES.length - 1]))
const gasto = (id: string, mes: number, dia: string, descricao: string, valor: number): Lancamento => ({
  id,
  envelope_id: 'e',
  cartao_id: null,
  valor,
  data: `${MESES[mes]}-${dia}`,
  descricao,
  apagado_em: null,
  criado_em: `${MESES[mes]}-${dia}T12:00:00Z`,
})
const GASTOS = MESES.flatMap((_, i) => [
  gasto(`m${i}`, i, '05', 'Supermercado', i ? 2000 : 2400),
  gasto(`c${i}`, i, '10', 'Canal de filmes', 60),
]).concat(gasto('d1', 0, '14', 'Dentista', 350), gasto('d2', 0, '15', 'Dentista', 350))

async function montar(
  op: { gastos?: Lancamento[]; guardada?: unknown; oculto?: boolean; papel?: string; mexe?: boolean } = {},
) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  let guardada: unknown = op.guardada ?? {}
  let semRede = false
  const falhar = (sim = true) => void (semRede = sim)
  const salvarConfig = vi.fn(async (_f: string, _k: string, v: unknown) => {
    if (semRede) throw new Error('sem internet')
    guardada = v
  })
  const lancamentos = vi.fn(async (_f: string, mes: string) =>
    (op.gastos ?? GASTOS).filter(l => l.data.startsWith(mes)),
  )
  const apagar = vi.fn()
  const abrirLancar = vi.fn()
  const toast = vi.fn()
  esconderValores(!!op.oculto)
  const value = {
    api: { config: async () => guardada, salvarConfig, lancamentos },
    familia: { id: 'ficticia', membroId: 'm', papel: op.papel ?? 'casal' },
    resumo: { envelopes: [] },
    versao: 0,
    oculto: !!op.oculto,
    toast,
    abrirLancar,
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
  const el = createElement(DinheiroQueEscapa, { podeApagar: () => op.mexe ?? true, apagar, ocupado: false })
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, el)))
  await act(async () => {})
  const clicar = async (texto: string) => {
    const b = box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === texto)[0]
    await act(async () => b.click())
  }
  return {
    box,
    texto: () => box.textContent.replace(/\s+/g, ' '),
    clicar,
    salvarConfig,
    lancamentos,
    apagar,
    abrirLancar,
    toast,
    falhar,
  }
}

it('mostra o que subiu, o que sai todo mês e o que parece em dobro', async () => {
  const a = await montar()
  expect(a.lancamentos).toHaveBeenCalledTimes(5)
  expect(a.texto()).toMatch(/Um gasto subiu R\$ 400/)
  expect(a.texto()).toContain('Canal de filmes')
  expect(a.texto()).toContain('Parece anotado duas vezes')
})

it('voltar ao que era fica guardado; tocar de novo desfaz a escolha', async () => {
  const a = await montar()
  await a.clicar('Voltar ao que era')
  expect(Object.values(a.salvarConfig.mock.calls[0][2] as object)).toEqual(['volta'])
  expect(a.texto()).toMatch(/Saem R\$ 400.* a menos por mês/)
  await a.clicar('Voltar ao que era')
  expect(a.salvarConfig.mock.calls[1][2]).toEqual({})
})

it('a mesma conta: só a segunda vai para a Lixeira', async () => {
  const a = await montar()
  await a.clicar('É a mesma')
  expect(a.apagar.mock.calls.map(c => c[0].id)).toEqual(['d2'])
})

it('são duas: não apaga nada e não pergunta de novo', async () => {
  const a = await montar()
  await a.clicar('São duas')
  expect(a.apagar).not.toHaveBeenCalled()
  expect(a.salvarConfig).toHaveBeenCalledWith('ficticia', 'gastos_escolhas', { 'dobro:d1:d2': 'duas' })
  expect(a.texto()).not.toContain('Parece anotado duas vezes')
})

it('desfazer tira só aquela resposta; se falhar, a barra avisa e deixa tentar de novo', async () => {
  const a = await montar()
  await a.clicar('São duas')
  await a.clicar('Fica assim')
  // a mesma ligação que useAvisos faz entre o aviso e a barra
  const inverso = a.toast.mock.calls[0][1] as () => Promise<void>
  const barra = new CentralDesfazer()
  barra.registrar({ rotulo: 'Última ação', desfazer: async () => (await inverso(), true) })
  a.falhar()
  await act(async () => void (await barra.executar()))
  expect([barra.erro, !!barra.atual]).toEqual([true, true])
  expect(barra.mensagem).toBe('Não foi possível desfazer. Tente de novo.')
  a.falhar(false)
  await act(async () => void (await barra.executar()))
  expect([barra.erro, barra.atual]).toEqual([false, null])
  expect(Object.values(a.salvarConfig.mock.lastCall![2] as object)).toEqual(['fica'])
})

it('gasto de outra pessoa não ganha o botão que apaga', async () => {
  const a = await montar({ mexe: false })
  expect(a.texto()).not.toContain('É a mesma')
  expect(a.texto()).toContain('quem anotou precisa apagar')
})

it('olho fechado: nenhum nome nem valor de gasto', async () => {
  const a = await montar({ oculto: true })
  expect(a.texto()).not.toMatch(/Supermercado|Mercado|Canal de filmes|Dentista|400|350|20%/)
  expect(a.texto()).toContain('Gráfico escondido.')
  const rotulos = a.box.buscar(n => !!n.getAttribute('aria-label')).map(n => n.getAttribute('aria-label'))
  expect(rotulos.join(' ')).not.toMatch(/Mercado|filmes|Dentista|\d/)
})

it('sem gasto anotado, diz o que falta e abre onde anotar', async () => {
  const a = await montar({ gastos: [] })
  expect(a.texto()).toContain('Falta informar.')
  await a.clicar('Anotar gastos ou colar o extrato do banco')
  expect(a.abrirLancar).toHaveBeenCalled()
})

it('quem não é do casal não vê nem busca nada', async () => {
  const a = await montar({ papel: 'pessoa' })
  expect(a.texto()).toBe('')
  expect(a.lancamentos).not.toHaveBeenCalled()
})

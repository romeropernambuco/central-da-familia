// 19/12: o "Rendeu por dia" mostrava data e valor só no ponteiro (dica da barra) e numa lista escondida para leitor de
// tela. Agora "Ver os 30 dias em lista" abre a mesma informação para todos, pelo teclado também. Confere: mesmos dados
// das dicas das barras, nada escondido por estilo, e com o olho fechado só pontinhos.
import { act, createElement } from 'react'
import { esconderValores } from './lib/olho'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { DocumentoTeste, NoTeste } from './telas/escritorio/numeros.dom-teste'
import { ContextoApp, type Ctx } from './app/contexto'
import { apiExemplo } from './api/exemplo'
import { Guardado } from './telas/guardado/Guardado'
import { definirModoFuncionario } from './telas/escritorio/AgenteDaAba'
const h = vi.hoisted(() => ({ g: null as any, estado: 'ok', motivo: 'segredo', e: null as any, atualizar: vi.fn() }))
vi.mock('./app/useDados2', () => ({
  useGuardado: () => ({ ...h, motivo: 'segredo' }),
  useFuturo: () => ({ saida: null }),
  useEscritorio: () => ({ ...h, perguntas: [], responder: vi.fn() }),
}))
let ctx: Ctx, doc: DocumentoTeste, box: NoTeste, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  doc = new DocumentoTeste()
  Object.assign(NoTeste.prototype, {
    focus() {},
    closest() {
      return null
    },
    querySelectorAll() {
      return []
    },
    getBoundingClientRect() {
      return { width: 800, height: 400 }
    },
  })
  Object.assign(doc.documentElement, { dataset: {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('Element', NoTeste)
  vi.stubGlobal('window', {
    document: doc,
    HTMLElement: NoTeste,
    HTMLIFrameElement: class {},
    innerWidth: 1200,
    addEventListener() {},
    removeEventListener() {},
  })
  vi.stubGlobal('location', { hash: '#/escritorio?aba=hoje&sem3d=1', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', {
    getItem() {
      return null
    },
    setItem() {},
  })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(async () => {}) } })
  const sessao = (await apiExemplo.sessao())!,
    familia = sessao.familias[0]
  ctx = {
    api: { ...apiExemplo, membros: async () => [] },
    sessao: { ...sessao, dono: false },
    familia,
    resumo: await apiExemplo.resumoHoje(familia.id),
    versao: 0,
    oculto: false,
    tentar: async (f: any) => {
      await f()
      return true
    },
    toast() {},
    explicar() {},
    recarregar: async () => {},
    abrirLancar() {},
  } as unknown as Ctx
  h.g = await apiExemplo.guardadoHoje(familia.id)
  h.e = await apiExemplo.escritorioHoje(familia.id)
  h.estado = 'ok'
  definirModoFuncionario('compacto')
  box = doc.createElement('div')
  doc.body.appendChild(box)
  root = createRoot(box as unknown as HTMLElement)
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})
async function render(T: any, props = {}) {
  await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, createElement(T, props))))
}
const button = (s: string) => box.buscar(n => n.tagName === 'BUTTON' && n.textContent === s)[0]
const lista = () => box.buscar(n => n.tagName === 'UL' && n.getAttribute('aria-label') === 'Rendimento por dia')
it('a lista dos 30 dias fica num botão "Ver os 30 dias em lista", visível, com os mesmos dados das barras', async () => {
  await render(Guardado)
  await act(async () => button('Rendeu por dia').click())
  const resumo = box.buscar(n => n.tagName === 'SUMMARY' && n.textContent === 'Ver os 30 dias em lista')
  expect(resumo).toHaveLength(1)
  const ul = lista()
  expect(ul).toHaveLength(1)
  // antes a lista ficava escondida por estilo (1 px, só para leitor de tela)
  expect(ul[0].getAttribute('style')).toBeNull()
  const dicas = box
    .buscar(n => n.tagName === 'I' && !!n.getAttribute('title'))
    .map(n => n.getAttribute('title')!.replace(': ', ''))
  const itens = ul[0].childNodes.map((li: any) => li.textContent)
  expect(itens).toHaveLength(h.g.por_dia_30.length)
  expect(itens).toEqual(dicas)
  expect(itens.join(' ')).toMatch(/R\$/)
})
it('com o olho fechado a lista continua navegável, mas sem nenhum valor', async () => {
  esconderValores(true)
  try {
    await render(Guardado)
    await act(async () => button('Rendeu por dia').click())
    const ul = lista()
    expect(ul).toHaveLength(1)
    expect(ul[0].childNodes).toHaveLength(h.g.por_dia_30.length)
    expect(ul[0].textContent).toContain('•••')
    expect(ul[0].textContent).not.toMatch(/R\$|não rende/)
  } finally {
    esconderValores(false)
  }
})

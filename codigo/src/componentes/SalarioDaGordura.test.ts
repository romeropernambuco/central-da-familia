// 23/12 (Galdino): o "i" ao lado do salário da gordura explica, em palavras simples, o que é aquele número.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import { DocumentoTeste, NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { O_QUE_E_O_SALARIO, SalarioDaGordura } from './SalarioDaGordura'

vi.mock('../app/useConfig', () => ({
  useConfig: () => [
    { pct: 3, base: 600000, desde: '2026-12', escolhido: false, salario_mes: 1500 },
    async () => true,
    null,
    true,
  ],
}))
vi.mock('../app/useDados2', () => ({ useGuardado: () => ({ g: { aplicacoes: [] } }) }))
vi.mock('../app/useLeituraRemota', () => ({ useLeituraRemota: () => ({ dado: null }) }))
vi.mock('../lib/resumo/guardado', () => ({ totaisGuardado: () => ({ total: 600000 }) }))
vi.mock('../lib/guardado', () => ({ rendeNoMesEstimado: () => 4000 }))

afterEach(() => vi.unstubAllGlobals())

async function montar(oculto: boolean) {
  const doc = new DocumentoTeste(),
    eventos = new EventTarget()
  Object.assign(doc.body, { classList: { toggle() {}, remove() {} } })
  Object.assign(doc.documentElement, { dataset: {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(eventos, { document: doc, HTMLElement: NoTeste, HTMLIFrameElement: class {} }))
  vi.stubGlobal('addEventListener', eventos.addEventListener.bind(eventos))
  vi.stubGlobal('removeEventListener', eventos.removeEventListener.bind(eventos))
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const explicar = vi.fn()
  const el = doc.createElement('div')
  doc.body.appendChild(el)
  const root = createRoot(el as unknown as HTMLElement)
  const valor = { oculto, explicar, api: {}, familia: { id: 'f', papel: 'casal' }, versao: 0 } as unknown as Ctx
  await act(async () =>
    root.render(createElement(ContextoApp.Provider, { value: valor }, createElement(SalarioDaGordura))),
  )
  return { el, explicar, root }
}

it('o "i" abre a explicação simples do salário da gordura', async () => {
  const { el, explicar, root } = await montar(false)
  const botao = el.buscar(x => x.getAttribute('aria-label') === 'O que é o salário da gordura?')[0]
  expect(botao).toBeDefined()
  await act(async () => botao.click())
  expect(explicar).toHaveBeenCalledWith(
    expect.objectContaining({ cabeca: 'O que é?', titulo: 'O que é o salário da gordura?', nota: O_QUE_E_O_SALARIO }),
  )
  await act(async () => root.unmount())
})

it('a explicação diz que não tira dinheiro do banco e não traz valor em reais', () => {
  expect(O_QUE_E_O_SALARIO).toContain('Não tira dinheiro do banco')
  expect(O_QUE_E_O_SALARIO).not.toContain('R$')
})

it('com o olho fechado o quadro some, e o "i" junto', async () => {
  const { el, root } = await montar(true)
  expect(el.buscar(x => x.getAttribute('aria-label') === 'O que é o salário da gordura?')).toHaveLength(0)
  await act(async () => root.unmount())
})

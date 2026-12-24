import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../../app/contexto'
import type { Api } from '../../api/tipos'
import { apiExemplo } from '../../api/exemplo'
import { AVISO_USAR_NUMERO } from '../../componentes/useEnsaio2029'
import { DocumentoTeste, NoTeste } from '../escritorio/numeros.dom-teste'
import { Parametros } from './Parametros'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  vi.unstubAllGlobals()
})
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as any

it('"Usar este número" do Ensaio só leva o valor ao campo do gasto de 2029; nada é gravado sem Salvar o objetivo', async () => {
  const doc = new DocumentoTeste()
  const janela = Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', janela)
  vi.stubGlobal('location', { hash: '#/planejamento', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const objetivoSalvar = vi.fn()
  const salvarConfig = vi.fn()
  const api = { ...apiExemplo, objetivoSalvar, salvarConfig } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async () => true,
  }
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () =>
    root.render(createElement(ContextoApp.Provider, { value: ctx as unknown as Ctx }, createElement(Parametros))),
  )
  const campo = () =>
    box.buscar(n => n.tagName === 'INPUT' && n.getAttribute('aria-label') === 'Gasto por mês em 2029')[0]
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(campo()).toBeTruthy()
  }, 5_000)
  const antes = props(campo()).value
  await act(async () => void janela.dispatchEvent(new CustomEvent(AVISO_USAR_NUMERO, { detail: 876_543 })))
  expect(props(campo()).value).not.toBe(antes)
  expect(String(props(campo()).value).replace(/\./g, '')).toBe('8765,43')
  // aviso estranho não mexe no campo
  await act(async () => void janela.dispatchEvent(new CustomEvent(AVISO_USAR_NUMERO, { detail: 'abc' })))
  await act(async () => void janela.dispatchEvent(new CustomEvent(AVISO_USAR_NUMERO, { detail: -5 })))
  expect(String(props(campo()).value).replace(/\./g, '')).toBe('8765,43')
  expect(objetivoSalvar).not.toHaveBeenCalled()
  expect(salvarConfig).not.toHaveBeenCalled()
})

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiExemplo, reiniciarExemplo } from '../api/exemplo'
import { recursosDaMutacao } from '../api/recursos'
import { ContextoApp, type Ctx } from '../app/contexto'
import { hojeRecife } from '../lib/formato'
import { esconderValores } from '../lib/olho'
import { mesMais } from '../lib/plano'
import { DocumentoTeste } from '../telas/escritorio/numeros.dom-teste'
import { Desejos } from '../telas/desejos/Desejos'

const roots: Root[] = []
beforeEach(() => reiniciarExemplo())
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
})

const F = 'fam-silva'
const criar = (nome: string, valor: number) =>
  apiExemplo.desejoCriar!(F, {
    nome,
    valor,
    mes: mesMais(hojeRecife().slice(0, 7), 2),
    volta_de: 'nada',
    volta: 0,
    volta_mes: null,
    antecipado: null,
    volta_certa: false,
  })
const naConta = async () => (await apiExemplo.futuroEntradas!(F)).entrada!.desejos.map(d => d.id)

async function abrir(papel = 'casal') {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('location', { hash: '#/desejos', search: '', pathname: '/', href: 'http://localhost/#/desejos' })
  const resumo = await apiExemplo.resumoHoje(F)
  const value = {
    api: apiExemplo,
    familia: { id: F, membroId: 'm-ana', membroNome: 'Ana', papel, nome: 'Silva', envelopeId: 'env-ana' },
    resumo,
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) =>
      f()
        .then(() => true)
        .catch(() => false),
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(Desejos))))
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(box.textContent).toContain('Tênis')
  })
  const fila = () =>
    box
      .buscar(n => n.getAttribute('aria-labelledby') === 'dFila')
      .map(n => n.textContent)
      .join('')
  const grupo = (nome: string) => box.buscar(n => n.getAttribute('aria-label') === nome)[0]
  return { box, fila, grupo }
}

it('marcar "Do meu salário" tira o desejo da fila e da conta de 2029; voltar para a família devolve', async () => {
  const id = await criar('Tênis', 1)
  await criar('Sofá', 3000)
  await criar('Fogão', 2000)
  const a = await abrir()
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(a.fila()).toContain('Tênis')
    expect(a.grupo('Quem paga: Tênis')).toBeTruthy()
  })
  expect(await naConta()).toContain(id)
  const tocar = async (nome: string) => {
    const b = a.grupo('Quem paga: Tênis').buscar(n => n.tagName === 'BUTTON' && n.textContent === nome)[0]
    await act(async () => b.click())
  }
  /** dono, 24/12/2026: a troca também mostra 2029 antes, e só vale depois do "ok" */
  const confirmar = async () => {
    const ok = () => a.box.buscar(n => n.tagName === 'BUTTON' && n.textContent === 'Confirmar')[0]
    await vi.waitFor(async () => {
      await act(async () => {})
      expect(ok().parentNode!.parentNode!.textContent).toMatch(
        /Em 2029.*Da família: .*Do meu salário: |Em 2029.*Do meu salário: .*Da família: /,
      )
    })
    await act(async () => ok().click())
  }
  await tocar('Do meu salário')
  expect(a.fila()).toContain('Tênis')
  expect(await naConta()).toContain(id)
  await confirmar()
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(a.fila()).not.toContain('Tênis')
    expect(a.fila()).toContain('Sofá')
    expect(a.box.textContent).toContain('Não desconta de novo em 2029.')
  })
  expect(await naConta()).not.toContain(id)
  await tocar('Da família')
  expect(a.fila()).not.toContain('Tênis')
  expect(await naConta()).not.toContain(id)
  await confirmar()
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(a.fila()).toContain('Tênis')
  })
  expect(await naConta()).toContain(id)
})

it('acima do limite, sai da fila mas continua na conta de 2029, e a tela diz', async () => {
  const id = await criar('Tênis', 900_000)
  await criar('Sofá', 3000)
  await criar('Fogão', 2000)
  await apiExemplo.salvarConfig(F, 'desejos_quem_paga', { [id]: 'salario' })
  const a = await abrir()
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(a.box.textContent).toContain('Por isso, continua na conta de 2029.')
    expect(a.fila()).toContain('já descontam 1 desejo do salário que passa do limite')
  })
  expect(a.fila()).not.toContain('Tênis')
  // a conta que já existia (cabe ou não cabe no plano) continua à vista
  const li = a.box.buscar(n => n.tagName === 'LI' && n.getAttribute('data-entidade') === id)[0]
  expect(li.textContent).toMatch(/plano|Não cabe|caixa/)
  expect(await naConta()).toContain(id)
})

it('mudar um desejo faz a conta de 2029 reler', () => {
  expect(recursosDaMutacao('desejoMudar', [])).toEqual(expect.arrayContaining(['desejos', 'projecao']))
})

it('a pessoa da família não vê a escolha', async () => {
  await criar('Tênis', 1)
  const a = await abrir('pessoa')
  expect(a.box.textContent).not.toMatch(/Quem paga|Do meu salário/)
})

it('a tela e a conta de 2029 usam o mesmo limite, mesmo com o mês já reduzido', async () => {
  const env = (await apiExemplo.resumoHoje(F)).envelopes.find(e => e.id === 'env-ana')!
  expect(env.limite_base!).toBeGreaterThan(env.limite_mes) // sem essa diferença, o teste não provaria nada
  const id = await criar('Tênis', env.limite_base!)
  await apiExemplo.salvarConfig(F, 'desejos_quem_paga', { [id]: 'salario' })
  const a = await abrir()
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(a.box.textContent).toContain('Não desconta de novo em 2029.')
  })
  expect(await naConta()).not.toContain(id)
})

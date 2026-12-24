// Casa: "Anotar pagamento" depois da visita marcada e o aviso de campo vazio nos dois cadastros.
// Só dados inventados e API simulada em memória.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiExemplo } from '../../api/exemplo'
import { ContextoApp, type Ctx } from '../../app/contexto'
import { rascunhos } from '../../app/rascunhos'
import { esconderValores } from '../../lib/olho'
import { DocumentoTeste, NoTeste } from '../escritorio/numeros.dom-teste'
import { Casa } from './Casa'

const HOJE = '2026-12-09' // quarta-feira, dia 3
const JARDINEIRO = { id: 'p1', nome: 'Pessoa Inventada', servico: 'Jardineiro', dia: 3, valor: 150 }
const roots: Root[] = []
let foco: NoTeste | null = null
const focar = (n: NoTeste) => void (foco = n)
beforeEach(() => {
  rascunhos.clear()
  esconderValores(false)
  foco = null
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${HOJE}T12:00:00-03:00`) })
})
afterEach(async () => {
  for (const r of roots.splice(0)) await act(async () => r.unmount())
  esconderValores(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Props = { onChange(e: unknown): void; onSubmit(e: unknown): unknown }
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as Props

async function montar(secao: string, cfg: Record<string, unknown>, oculto = false) {
  const doc = new DocumentoTeste()
  const box = doc.createElement('div')
  Object.assign(NoTeste.prototype, {
    focus(this: NoTeste) {
      focar(this)
    },
    closest: () => null,
    querySelectorAll: () => [],
  })
  Object.assign(doc, { getElementById: (id: string) => box.buscar(n => n.getAttribute('id') === id)[0] ?? null })
  vi.stubGlobal('document', doc)
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), { document: doc, HTMLElement: NoTeste, HTMLIFrameElement: class {} }),
  )
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('location', {
    hash: `#/casa?secao=${secao}`,
    search: '?sem3d',
    origin: 'https://teste.invalid',
    pathname: '/',
  })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  esconderValores(oculto)
  const vazio = async () => []
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => void (cfg[k] = v))
  const abrirLancar = vi.fn()
  const value = {
    api: {
      ...apiExemplo,
      membros: vazio,
      lancamentos: vazio,
      avisosCasa: vazio,
      config: async (_f: string, k: string, padrao: unknown) => (k in cfg ? structuredClone(cfg[k]) : padrao),
      salvarConfig,
      escritorioHoje: async () => ({ funcionarios: [], entregue: [], trabalhando: [], precisa_de_voce: [] }),
    },
    familia: { id: 'ficticia', papel: 'casal', nome: 'Teste', membroId: 'm', membroNome: 'Teste' },
    resumo: null,
    versao: 0,
    oculto,
    toast() {},
    abrirLancar,
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) =>
      f().then(
        () => true,
        () => false,
      ),
  } as unknown as Ctx
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(Casa))))
  await act(async () => {})
  const botao = (t: string) => box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === t)[0]
  const clicar = async (t: string) => {
    expect(botao(t), t).toBeDefined()
    await act(async () => botao(t).click())
    await act(async () => {})
  }
  const campo = (rotulo: string) => {
    const l = box.buscar(n => n.tagName === 'LABEL' && n.buscar(s => s.tagName === 'SPAN')[0]?.textContent === rotulo)
    expect(l, rotulo).toHaveLength(1)
    return l[0].buscar(n => n.tagName === 'INPUT')[0]
  }
  const escrever = (rotulo: string, value: string) =>
    act(async () => props(campo(rotulo)).onChange({ target: { value } }))
  const salvar = async () => {
    const form = box.buscar(n => n.tagName === 'FORM')[0]
    await act(async () => void props(form).onSubmit({ preventDefault() {} }))
    await act(async () => {})
  }
  const avisos = () =>
    box.buscar(n => n.getAttribute('role') === 'alert' && n.textContent.startsWith('Informe')).map(n => n.textContent)
  return { box, botao, clicar, campo, escrever, salvar, avisos, salvarConfig, abrirLancar }
}

it('"Veio hoje" marca a visita e vira "Anotar pagamento", que abre o lançamento sem marcar de novo', async () => {
  const a = await montar('prestadores', { casa_prestadores: [JARDINEIRO] })
  expect(a.botao('Anotar pagamento')).toBeUndefined()
  expect(a.box.textContent).toContain('É hoje.')
  await a.clicar('Veio hoje')
  expect(a.salvarConfig).toHaveBeenCalledWith('ficticia', 'casa_prestadores', [{ ...JARDINEIRO, ultimaVez: HOJE }])
  expect(a.abrirLancar).toHaveBeenCalledTimes(1)
  expect(a.botao('Veio hoje')).toBeUndefined()
  expect(a.box.textContent).toContain('veja em Gastos e entradas se o pagamento já foi anotado')
  expect(a.box.textContent).not.toContain('É hoje.')

  await a.clicar('Anotar pagamento')
  expect(a.salvarConfig).toHaveBeenCalledTimes(1)
  expect(a.abrirLancar).toHaveBeenCalledTimes(2)
  expect(a.abrirLancar).toHaveBeenLastCalledWith(
    expect.objectContaining({ valor: 150, descricao: 'Jardineiro Pessoa Inventada' }),
  )
})

it('visita de outro dia continua com "Veio hoje" e todos os outros botões', async () => {
  const a = await montar('prestadores', { casa_prestadores: [{ ...JARDINEIRO, ultimaVez: '2026-12-02' }] })
  expect(a.botao('Veio hoje')).toBeDefined()
  expect(a.box.textContent).toContain('veio por último 02/12')
  expect(a.box.textContent).toContain('Confirmar')
  expect(a.botao('Novo serviço')).toBeDefined()
})

it('olho fechado: depois da visita não aparece valor nem nome', async () => {
  const a = await montar(
    'prestadores',
    { casa_prestadores: [{ ...JARDINEIRO, servico: 'Vidraceiro', ultimaVez: HOJE }] },
    true,
  )
  expect(a.botao('Anotar pagamento')).toBeDefined()
  expect(a.box.textContent).not.toMatch(/150|Vidraceiro|Pessoa Inventada/)
})

it('Novo serviço: avisa o campo vazio, leva até ele e só grava completo', async () => {
  const a = await montar('prestadores', { casa_prestadores: [] })
  await a.clicar('Novo serviço')
  await a.salvar()
  expect(a.avisos()).toEqual(['Informe o serviço, por exemplo Jardineiro.'])
  expect(foco).toBe(a.campo('Serviço'))
  await a.escrever('Serviço', '   ')
  expect(a.avisos(), 'só espaços não conta').toHaveLength(1)
  await a.escrever('Serviço', 'Piscineiro')
  expect(a.avisos(), 'corrigiu, o aviso some').toEqual([])
  await a.salvar()
  expect(a.avisos()).toEqual(['Informe o nome da pessoa.'])
  expect(foco).toBe(a.campo('Nome da pessoa'))
  expect(a.campo('Nome da pessoa').getAttribute('aria-invalid')).toBe('true')
  expect(a.salvarConfig).not.toHaveBeenCalled()
  await a.escrever('Nome da pessoa', 'Outra Inventada')
  await a.salvar()
  expect(a.salvarConfig).toHaveBeenCalledWith('ficticia', 'casa_prestadores', [
    expect.objectContaining({ servico: 'Piscineiro', nome: 'Outra Inventada', dia: 6 }),
  ])
})

it('pessoa da Folha: avisa nome e salário vazios, leva até o campo e só grava completo', async () => {
  const a = await montar('folha', { casa_folha: { pessoas: [], daePaga: {} } })
  await a.clicar('Cadastrar pessoa')
  await a.salvar()
  expect(a.avisos()).toEqual(['Informe o nome da pessoa.'])
  expect(foco).toBe(a.campo('Nome'))
  await a.escrever('Nome', 'Outra Inventada')
  await a.salvar()
  expect(a.avisos()).toEqual(['Informe o salário na carteira.'])
  expect(foco).toBe(a.campo('Salário na carteira'))
  expect(a.salvarConfig).not.toHaveBeenCalled()
  await a.escrever('Salário na carteira', '1900')
  expect(a.avisos()).toEqual([])
  await a.salvar()
  expect(a.salvarConfig).toHaveBeenCalledWith('ficticia', 'casa_folha', {
    pessoas: [expect.objectContaining({ nome: 'Outra Inventada', funcao: 'Assessor da Casa', salario: 1900 })],
    daePaga: {},
  })
})

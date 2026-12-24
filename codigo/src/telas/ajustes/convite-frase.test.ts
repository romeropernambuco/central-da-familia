// Frase do convite em "Família e ajustes": só fala em cancelar quando a ação existe (commit 7883f5e).
// Tudo fictício: família, pessoas, e-mails (.invalid) e API (a de exemplo com partes trocadas). Sem rede e sem banco:
// o documento é o falso de numeros.dom-teste e o link do WhatsApp nunca é aberto, só lido.
// Limite: isto prova a tela. Não prova o banco real, as permissões nem o estado do convite antigo no servidor.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import realTs from '../../api/real.ts?raw'
import { ContextoApp, type Ctx } from '../../app/contexto'
import { apiExemplo } from '../../api/exemplo'
import { protegerApi } from '../../api/protegida'
import type { Api, ConviteFamilia } from '../../api/tipos'
import { DocumentoTeste, NoTeste } from '../escritorio/numeros.dom-teste'
import { Ajustes } from './Ajustes'

const FRASE_EXEMPLO = 'Se ela usar outro e-mail, cancele e convide de novo.'
const FRASE_REAL = 'Por aqui, ainda não dá para cancelar um convite nem trocar o e-mail dele.'
const PENDENTE: ConviteFamilia = {
  id: 'cv-teste',
  membroId: 'cv-teste',
  nome: 'Pessoa Teste',
  email: 'pessoa@exemplo.invalid',
  papel: 'pessoa',
  situacao: 'esperando',
  enviado_em: '2026-12-01',
}
const familiaTeste = (papel: 'casal' | 'pessoa') => ({
  id: 'f-teste',
  nome: 'Família Teste',
  papel,
  membroNome: 'Ana Teste',
  envelopeId: null,
  membroId: 'm-teste',
})

let box: NoTeste
let root: ReturnType<typeof createRoot>
let toast: ReturnType<typeof vi.fn>
beforeEach(() => {
  const doc = new DocumentoTeste()
  Object.assign(doc.documentElement, { dataset: {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), {
      document: doc,
      HTMLElement: NoTeste,
      HTMLIFrameElement: class {},
      scrollTo() {},
    }),
  )
  vi.stubGlobal('location', {
    origin: 'https://teste.invalid',
    pathname: '/app/',
    protocol: 'https:',
    search: '?sem3d',
    hash: '#/ajustes',
  })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('addEventListener', vi.fn())
  vi.stubGlobal('removeEventListener', vi.fn())
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  toast = vi.fn()
  box = doc.createElement('div')
  doc.body.appendChild(box)
  root = createRoot(box as unknown as HTMLElement)
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

/** Monta a aba com a API de exemplo e as trocas do caso. `tentar` imita o app: falhou, mostra o motivo. */
async function montar(trocas: Partial<Api>, papel: 'casal' | 'pessoa' = 'casal') {
  const familia = familiaTeste(papel)
  const ctx = {
    api: { ...apiExemplo, membros: async () => [], convites: async () => [PENDENTE], ...trocas },
    sessao: { userId: 'u-teste', email: 'ana@exemplo.invalid', familias: [familia], dono: false },
    familia,
    oculto: false,
    versao: 0,
    toast,
    tentar: async (f: () => Promise<unknown>) => {
      try {
        await f()
        return true
      } catch (e) {
        toast(e instanceof Error ? e.message : 'falhou')
        return false
      }
    },
    abrirLancar: vi.fn(),
  } as unknown as Ctx
  await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, createElement(Ajustes))))
}
const acao = (texto: string) =>
  box.buscar(n => ['A', 'BUTTON'].includes(n.tagName) && n.textContent === texto)[0] as NoTeste | undefined
const tocar = async (texto: string) => {
  const b = acao(texto)
  expect(b, texto).toBeDefined()
  await act(async () => b!.click())
}
/** Modo real simulado: a API de exemplo sem as duas ações, como o real.ts de hoje. */
const SEM_ACOES: Partial<Api> = { modo: 'real', cancelarConvite: undefined, reenviarConvite: undefined }

it('1 exemplo com as ações: frase de cancelar, botão Cancelar e validade', async () => {
  await montar({ cancelarConvite: vi.fn(async () => {}), reenviarConvite: vi.fn(async () => {}) })
  expect(box.textContent).toContain(FRASE_EXEMPLO)
  expect(box.textContent).not.toContain(FRASE_REAL)
  expect(acao('Cancelar convite')).toBeDefined()
  expect(box.textContent).toContain('vale até')
})

it('2 real simulado sem as ações: frase sem promessa, sem Cancelar e sem validade', async () => {
  await montar(SEM_ACOES)
  expect(box.textContent).toContain(FRASE_REAL)
  expect(box.textContent).not.toContain('cancele')
  expect(acao('Cancelar convite')).toBeUndefined()
  expect(box.textContent).not.toContain('vale até')
})

it.each([
  [true, true],
  [true, false],
  [false, true],
  [false, false],
])('3 frase e botões concordam (cancelar=%s, reenviar=%s)', async (cancelar, reenviar) => {
  await montar({
    cancelarConvite: cancelar ? vi.fn(async () => {}) : undefined,
    reenviarConvite: reenviar ? vi.fn(async () => {}) : undefined,
  })
  expect(box.textContent.includes(FRASE_EXEMPLO)).toBe(cancelar)
  expect(box.textContent.includes(FRASE_REAL)).toBe(!cancelar)
  expect(acao('Cancelar convite') !== undefined).toBe(cancelar)
  expect(box.textContent.includes('vale até')).toBe(reenviar)
})

it('4 cancelar que falha: mostra o motivo, não avisa "cancelado", não relê a lista e a frase fica', async () => {
  const convites = vi.fn(async () => [PENDENTE])
  const cancelarConvite = vi.fn(async () => {
    throw new Error('Esse convite não existe mais.')
  })
  await montar({ convites, cancelarConvite, reenviarConvite: vi.fn(async () => {}) })
  const leituras = convites.mock.calls.length
  await tocar('Cancelar convite')
  await tocar('Sim, cancelar o convite')
  expect(cancelarConvite).toHaveBeenCalledOnce()
  expect(toast).toHaveBeenCalledWith('Esse convite não existe mais.')
  expect(toast.mock.calls.some(([m]) => /cancelado/.test(String(m)))).toBe(false)
  expect(convites.mock.calls.length).toBe(leituras)
  expect(box.textContent).toContain(FRASE_EXEMPLO)
})

it('5 lista que não carrega: aviso de erro e nenhuma frase nem botão de convite', async () => {
  await montar({
    ...SEM_ACOES,
    convites: async () => {
      throw new Error('sem rede (fictício)')
    },
  })
  expect(box.textContent).toContain('Não foi possível buscar a família.')
  expect(box.textContent).not.toContain(FRASE_REAL)
  expect(box.textContent).not.toContain(FRASE_EXEMPLO)
  expect(acao('Reenviar')).toBeUndefined()
  expect(acao('Cancelar convite')).toBeUndefined()
})

it('6 pessoa da família (só a tela): sem lista, sem frase, sem convidar e sem ler convites', async () => {
  const convites = vi.fn(async () => [PENDENTE])
  await montar({ ...SEM_ACOES, convites }, 'pessoa')
  expect(box.textContent).toContain('Quem convida e cuida da família é o casal.')
  expect(box.textContent).not.toContain('Quem está na família')
  expect(box.textContent).not.toContain(FRASE_REAL)
  expect(acao('Convidar')).toBeUndefined()
  expect(convites).not.toHaveBeenCalled()
})

it('7 reenviar no real simulado: só o link lido, sem abrir, e o aviso não promete validade', async () => {
  await montar(SEM_ACOES)
  const reenviar = acao('Reenviar')
  expect(reenviar?.tagName).toBe('A')
  expect(reenviar?.getAttribute('href')).toMatch(/^https:\/\/wa\.me\//)
  await tocar('Reenviar')
  expect(toast).toHaveBeenCalledWith('Mande a mensagem de novo para Pessoa Teste no WhatsApp que abriu.')
  expect(toast.mock.calls.some(([m]) => /14 dias|vale mais/.test(String(m)))).toBe(false)
})

it('extra: o real.ts de hoje não tem cancelar nem reenviar convite', () => {
  expect(realTs).not.toMatch(/\bcancelarConvite\b/)
  expect(realTs).not.toMatch(/\breenviarConvite\b/)
})

it('extra: o envoltório da API não inventa as ações que faltam', () => {
  const api = protegerApi({ ...apiExemplo, cancelarConvite: undefined, reenviarConvite: undefined })
  expect(api.cancelarConvite).toBeUndefined()
  expect(api.reenviarConvite).toBeUndefined()
})

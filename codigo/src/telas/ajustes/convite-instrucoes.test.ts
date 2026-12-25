// Instruções do convite: a dica da tela e a mensagem do WhatsApp ensinam a entrada de hoje (link por e-mail e senha).
// Tudo fictício: família, pessoas, e-mails (.invalid) e API (a de exemplo com partes trocadas). Sem rede e sem banco:
// o documento é o falso de numeros.dom-teste e o link do WhatsApp nunca é aberto, só lido.
// Limite: isto prova os textos e os botões da tela. Não prova o e-mail que o servidor manda de verdade.
import { act, createElement, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../../app/contexto'
import { apiExemplo } from '../../api/exemplo'
import type { Api, ConviteFamilia } from '../../api/tipos'
import { mensagemConvite } from '../../lib/formato'
import { Entrar } from '../entrar/Entrar'
import { DocumentoTeste, NoTeste } from '../escritorio/numeros.dom-teste'
import { Ajustes } from './Ajustes'

const DICA =
  'A pessoa entra com esse e-mail. Na primeira vez, ela toca em "Primeiro acesso ou esqueci a senha", recebe um link e cria a senha.'
const LINK = 'https://teste.invalid/app/'
const mensagemEsperada = (nome: string, email: string) =>
  `Oi, ${nome}! Coloquei a casa na Central da Família. Entra aqui para ver o nosso número do dia: ${LINK} ` +
  'No iPhone: toque e segure o link e escolha "Abrir no Safari" (não abra dentro do WhatsApp). ' +
  `Na primeira vez, toque em "Primeiro acesso ou esqueci a senha", escreva o seu e-mail (${email}) e toque em "Receber o link". ` +
  'Abra o e-mail que chegar neste mesmo celular, toque no link e crie a sua senha. ' +
  'Depois, no Safari, toque em Compartilhar e em "Adicionar à Tela de Início".'
const PENDENTE: ConviteFamilia = {
  id: 'cv-teste',
  membroId: 'cv-teste',
  nome: 'Pessoa Teste',
  email: 'pessoa@exemplo.invalid',
  papel: 'pessoa',
  situacao: 'esperando',
  enviado_em: '2026-12-01',
}

let box: NoTeste
let root: ReturnType<typeof createRoot>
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
  box = doc.createElement('div')
  doc.body.appendChild(box)
  root = createRoot(box as unknown as HTMLElement)
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

async function montar(tela: ReactElement, trocas: Partial<Api> = {}) {
  const familia = {
    id: 'f-teste',
    nome: 'Família Teste',
    papel: 'casal',
    membroNome: 'Ana Teste',
    envelopeId: null,
    membroId: 'm-teste',
  }
  const ctx = {
    api: { ...apiExemplo, membros: async () => [], convites: async () => [], ...trocas },
    sessao: { userId: 'u-teste', email: 'ana@exemplo.invalid', familias: [familia], dono: false },
    familia,
    oculto: false,
    versao: 0,
    toast: vi.fn(),
    tentar: async (f: () => Promise<unknown>) => {
      await f()
      return true
    },
    trocarSessao: vi.fn(),
    abrirLancar: vi.fn(),
  } as unknown as Ctx
  await act(async () => root.render(createElement(ContextoApp.Provider, { value: ctx }, tela)))
}

const acao = (texto: string) =>
  box.buscar(n => ['A', 'BUTTON'].includes(n.tagName) && n.textContent === texto)[0] as NoTeste | undefined
const tocar = async (texto: string) => {
  const b = acao(texto)
  expect(b, texto).toBeDefined()
  await act(async () => b!.click())
}
/** Digita no campo pela dica dele, como a pessoa faria (o React do documento falso só ouve pela propriedade). */
const digitar = async (dica: string, valor: string) => {
  const campo = box.buscar(n => n.tagName === 'INPUT' && n.getAttribute('placeholder') === dica)[0]
  expect(campo, dica).toBeDefined()
  const props = Object.entries(campo).find(([k]) => k.startsWith('__reactProps'))![1] as {
    onChange(e: { target: { value: string } }): void
  }
  await act(async () => props.onChange({ target: { value: valor } }))
}
/** O texto que o WhatsApp abriria, lido do endereço do botão. */
const textoDoWhatsApp = (botao: string) =>
  new URL(acao(botao)!.getAttribute('href') ?? '').searchParams.get('text') ?? ''

it('1 a dica embaixo do e-mail ensina o link e a senha, sem falar em código', async () => {
  await montar(createElement(Ajustes))
  expect(box.textContent).toContain(DICA)
  expect(box.textContent).not.toContain('6 números')
})

it('2 convidar: a mensagem sai com o nome, o e-mail digitado e os passos de hoje', async () => {
  const convidar = vi.fn(async () => ({}))
  await montar(createElement(Ajustes), { convidar } as unknown as Partial<Api>)
  await digitar('Ex.: Helena', 'Bruno')
  await digitar('pessoa@email.com', 'bruno@exemplo.invalid')
  await tocar('Convidar')
  expect(convidar).toHaveBeenCalledOnce()
  expect(textoDoWhatsApp('Abrir o WhatsApp com o convite')).toBe(mensagemEsperada('Bruno', 'bruno@exemplo.invalid'))
})

it('3 reenviar: vai a mesma mensagem', async () => {
  await montar(createElement(Ajustes), { convites: async () => [PENDENTE] })
  expect(textoDoWhatsApp('Reenviar')).toBe(mensagemEsperada('Pessoa Teste', 'pessoa@exemplo.invalid'))
})

it('4 os botões citados na mensagem existem na tela de entrar, na ordem dos passos', async () => {
  const m = mensagemConvite('pessoa', { familia: 'Teste', quem: 'Bruno', link: LINK, email: 'bruno@exemplo.invalid' })
  const [, primeiro, segundo] = /toque em "([^"]+)", escreva o seu e-mail .* e toque em "([^"]+)"/.exec(m) ?? []
  await montar(createElement(Entrar))
  expect(acao(segundo)).toBeUndefined()
  await tocar(primeiro)
  expect(acao(segundo)).toBeDefined()
  expect(box.textContent).toContain('você cria a sua senha')
})

it('5 convite sem e-mail: a frase continua inteira, sem parênteses vazios', () => {
  const m = mensagemConvite('pessoa', { familia: 'Teste', quem: '', link: LINK })
  expect(m).toMatch(/^Oi! Coloquei/)
  expect(m).toContain('escreva o seu e-mail e toque em "Receber o link".')
  expect(m).not.toMatch(/\(\)|undefined|6 números/)
})

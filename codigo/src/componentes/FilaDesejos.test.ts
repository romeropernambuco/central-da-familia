import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { apiExemplo, reiniciarExemplo } from '../api/exemplo'
import type { DesejoTela } from '../api/tipos'
import { ContextoApp, type Ctx } from '../app/contexto'
import type { FuturoEntrada } from '../lib/futuro'
import { esconderValores } from '../lib/olho'
import { DocumentoTeste } from '../telas/escritorio/numeros.dom-teste'
import { Desejos, desejoDoMotor } from '../telas/desejos/Desejos'
import { FilaDesejos, frasesDaFila } from './FilaDesejos'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.unstubAllGlobals()
})

// Família inventada: recebe R$ 50.000 em junho e R$ 50.000 em dezembro de 2027.
const desejo = (id: string, nome: string, extra: Partial<DesejoTela> = {}): DesejoTela => ({
  id,
  nome,
  dono_membro: 'm',
  dono_nome: 'Teste',
  meu: true,
  valor: 45000,
  mes: '2027-02',
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando',
  ...extra,
})
const recebe = (id: string, mes: string) => ({
  id,
  dono: '',
  valor: 5_000_000,
  mes_previsto: mes,
  mes_novo: null,
  certo: true,
  recebido: false,
})
const LISTA = [
  desejo('v', 'Viagem'),
  desejo('c', 'Carro', { meu: false }),
  desejo('f', 'Geladeira', { situacao: 'feito' }),
]
const noMotor = (d: DesejoTela) => desejoDoMotor(d, d.id, d.dono_membro)
const ENTRADA: FuturoEntrada = {
  hoje: '2026-12-23',
  saldo_caixa: 3_000_000,
  aplicacoes: [],
  recebimentos: [recebe('r1', '2027-06'), recebe('r2', '2027-12')],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: LISTA.slice(0, 2).map(noMotor),
  imoveis: [],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 100_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0', 2027: '0', 2028: '0' },
    aliq_proj: '0.225',
    piso_meses: 1,
    teto_mes: 100_000,
    mes_reajuste: 1,
  },
}

async function montar(
  op: { guardada?: unknown; lista?: DesejoTela[]; oculto?: boolean; falhaAoGravar?: boolean } = {},
) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  let guardada: unknown = op.guardada ?? []
  const salvarConfig = vi.fn(async (_f: string, _k: string, v: unknown) => {
    if (op.falhaAoGravar) throw new Error('sem internet')
    guardada = v
  })
  const oculto = !!op.oculto
  esconderValores(oculto)
  const value = {
    api: { config: async () => guardada, salvarConfig },
    familia: { id: 'ficticia', membroId: 'm', papel: 'casal' },
    versao: 0,
    oculto,
    toast() {},
    tentar: async (f: () => Promise<unknown>) =>
      f()
        .then(() => true)
        .catch(() => false),
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () =>
    root.render(
      createElement(
        ContextoApp.Provider,
        { value },
        createElement(FilaDesejos, { lista: op.lista ?? LISTA, entrada: ENTRADA, noMotor }),
      ),
    ),
  )
  const linhas = () => box.buscar(n => n.tagName === 'LI').map(n => n.textContent.replace(/\s+/g, ' '))
  const clicar = async (nome: string) => {
    const b = box.buscar(n => n.getAttribute('aria-label') === nome)[0]
    await act(async () => b.click())
  }
  return { box, linhas, clicar, salvarConfig }
}

it('mostra a ordem e o mês de cada um; o que já foi feito não entra', async () => {
  const a = await montar()
  expect(a.linhas()).toHaveLength(2)
  expect(a.linhas()[0]).toMatch(/^1ºViagemCabe em 06\/2027/)
  expect(a.linhas()[1]).toMatch(/^2ºCarroCabe em 12\/2027/)
  expect(a.linhas()[0]).toMatch(/Tira R\$.* por mês de 2029/)
})

it('descer troca a ordem, guarda e recalcula o mês, mesmo com desejo da outra pessoa', async () => {
  const a = await montar()
  await a.clicar('Descer Viagem')
  expect(a.salvarConfig).toHaveBeenCalledWith('ficticia', 'desejos_ordem', ['c', 'v'])
  expect(a.linhas()[0]).toMatch(/^1ºCarroCabe em 06\/2027/)
  expect(a.linhas()[1]).toMatch(/^2ºViagemCabe em 12\/2027/)
  expect(a.box.textContent).toContain('Viagem está em 2º lugar.')
})

it('abre na ordem que foi guardada', async () => {
  expect((await montar({ guardada: ['c', 'v'] })).linhas()[0]).toContain('Carro')
})

it('na ponta, a seta não faz nada', async () => {
  const a = await montar()
  await a.clicar('Subir Viagem')
  await a.clicar('Descer Carro')
  expect(a.salvarConfig).not.toHaveBeenCalled()
})

it('se a gravação falha, a ordem volta e não diz que mudou', async () => {
  const a = await montar({ falhaAoGravar: true })
  await a.clicar('Descer Viagem')
  expect(a.linhas()[0]).toContain('Viagem')
  expect(a.box.textContent).not.toContain('lugar.')
})

it('com o olho fechado não mostra nome, mês nem valor', async () => {
  const texto = (await montar({ oculto: true })).box.textContent
  expect(texto).toContain('Resultado escondido.')
  expect(texto).not.toMatch(/R\$|2027|Viagem|Carro/)
})

it('com um desejo só, não há fila', async () => {
  expect((await montar({ lista: LISTA.slice(0, 1) })).box.textContent).toBe('')
})

it('diz quando não cabe e quando o caixa já está apertado', () => {
  const l = { id: 'x', mes: null, depois: false, apertado: false, tira: 0 }
  expect(frasesDaFila(l, '2027-02')).toEqual({
    mes: 'Não cabe até 12/2028 com os que estão na frente.',
    efeito: 'Não muda 2029.',
  })
  expect(frasesDaFila({ ...l, mes: '2027-02', apertado: true }, '2027-02').mes).toContain('já está apertado')
})

it.each([
  ['casal', 1],
  ['pessoa', 0],
  ['filha', 0],
])('na tela Desejos, papel %s vê %i fila', async (papel, filas) => {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('location', { hash: '#/desejos', search: '', pathname: '/', href: 'http://localhost/#/desejos' })
  reiniciarExemplo()
  const value = {
    api: { ...apiExemplo, desejos: async () => LISTA, futuroEntradas: async () => ({ entrada: ENTRADA, faltam: [] }) },
    familia: { id: 'fam-silva', membroId: 'm', membroNome: 'Teste', papel, nome: 'Teste' },
    resumo: null,
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async () => true,
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, createElement(Desejos))))
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(box.textContent).toContain('Carro')
  })
  expect(box.buscar(n => n.getAttribute('aria-labelledby') === 'dFila')).toHaveLength(filas)
})

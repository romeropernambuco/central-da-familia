import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { apiExemplo } from '../api/exemplo'
import { ContextoApp, type Ctx } from '../app/contexto'
import { mesAnterior, mesLongo } from '../lib/formato'
import { esconderValores } from '../lib/olho'
import { Casa } from '../telas/casa/Casa'
import { DocumentoTeste, NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { CustoDaCasa } from './CustoDaCasa'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  esconderValores(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const CONFIG: Record<string, unknown> = {
  casa_prestadores: [{ id: 's1', nome: 'Pessoa Inventada', servico: 'Diarista', dia: 2, valor: 200 }],
  contas_fixas: [
    { id: 'c1', nome: 'Condomínio', valor: 1100, dia: 5 },
    { id: 'c2', nome: 'Luz', valor: 360, dia: 8 },
  ],
  contas_ano: [{ id: 'a1', nome: 'IPTU', valor: 1200, mes: 2, dia: 10, parcelas: 1, pagas: [] }],
  casa_folha: { pessoas: [{ id: 'p', nome: 'Pessoa Inventada', funcao: 'Cozinha', salario: 1800 }] },
}
const ENVELOPE = { id: 'f', nome: 'Feira', regra: 'semanal', casa: true, teto_semana: 600, limite_mes: 2400 }

async function montar(
  op: { oculto?: boolean; papel?: string; config?: Record<string, unknown>; casa?: boolean; falha?: boolean } = {},
) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00-03:00') })
  const doc = new DocumentoTeste()
  Object.assign(NoTeste.prototype, { closest: () => null, querySelectorAll: () => [] })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('location', { hash: '#/casa?secao=custo', search: '', origin: 'https://teste.invalid', pathname: '/' })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const guardado: Record<string, unknown> = { ...(op.config ?? CONFIG) }
  const config = vi.fn(async (_f: string, k: string, padrao: unknown) => {
    if (op.falha && k === 'contas_fixas') throw new Error('sem internet')
    return k in guardado ? guardado[k] : padrao
  })
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => void (guardado[k] = v))
  const futuroEntradas = vi.fn(() => apiExemplo.futuroEntradas!('x'))
  const recarregar = vi.fn(async () => {})
  const abrir = vi.fn()
  esconderValores(!!op.oculto)
  const vazio = async () => []
  const value = {
    api: {
      config,
      salvarConfig,
      futuroEntradas,
      lancamentos: vazio,
      avisosCasa: vazio,
      membros: vazio,
      casaDaEquipe: () => new Promise(() => {}),
      escritorioHoje: async () => ({ funcionarios: [], entregue: [], trabalhando: [], precisa_de_voce: [] }),
    },
    familia: { id: 'ficticia', membroId: 'm', papel: op.papel ?? 'casal', nome: 'Teste' },
    resumo: { envelopes: [{ ...ENVELOPE, livre: 0, gasto_mes: 0 }] },
    versao: 0,
    oculto: !!op.oculto,
    toast() {},
    recarregar,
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
  const el = op.casa ? createElement(Casa) : createElement(CustoDaCasa, { abrir })
  await act(async () => root.render(createElement(ContextoApp.Provider, { value }, el)))
  await act(async () => new Promise(r => setTimeout(r, 60)))
  const clicar = async (texto: string) => {
    const b = box.buscar(n => n.tagName === 'BUTTON' && n.textContent.trim() === texto)[0]
    expect(b, texto).toBeDefined()
    await act(async () => b.click())
    await act(async () => {})
  }
  const lidas = () => config.mock.calls.map(c => c[1])
  return {
    box,
    texto: () => box.textContent.replace(/\s+/g, ' '),
    clicar,
    salvarConfig,
    futuroEntradas,
    recarregar,
    abrir,
    lidas,
  }
}

it('mostra o total sem a folha e com a folha, e a semana que aperta', async () => {
  const a = await montar()
  // janeiro: 4 feiras, 4 visitas, condomínio e luz = 4.660; a folha soma 1.800 + 200
  expect(a.texto()).toContain('R$ 4.660 em janeiro, sem a folha. A semana de 4 a 10 aperta: R$ 2.260.')
  expect(a.texto()).toContain('É quando vencem Condomínio e Luz, junto com Feira e Diarista.')
  expect(a.texto()).toContain('R$ 6.660')
  expect(a.texto()).toMatch(/gasto previsto para 2029.*Se esse gasto já conta a casa, não some de novo/)
})

it('troca para este mês', async () => {
  const a = await montar()
  await a.clicar('Este mês')
  expect(a.texto()).toContain('Quanto custa a casa em dezembro')
  expect(a.texto()).toContain(`O que mudou contra ${mesLongo(`${mesAnterior('2026-12')}-01`)}`)
})

it('simular muda a resposta e não grava nada', async () => {
  const a = await montar()
  await a.clicar('A cada 15 dias')
  expect(a.texto()).toMatch(/2029 ganha R\$ [\d.]+ por mês \(estimativa\)/)
  expect(a.texto()).toContain('saem R$ 433,33 a menos por mês')
  expect(a.texto()).toContain('R$ 4.260 em janeiro')
  await a.clicar('Voltar ao que é hoje')
  expect(a.texto()).toContain('Toque em uma opção e veja a resposta aqui.')
  expect(a.salvarConfig).not.toHaveBeenCalled()
})

it('gás: volta a usar e sai de novo, sem tocar nas trocas', async () => {
  const a = await montar()
  expect(a.texto()).toContain('não se aplica nesta casa')
  await a.clicar('Voltar a usar o gás')
  expect(a.salvarConfig).toHaveBeenLastCalledWith('ficticia', 'casa_custo', { usaGas: true, doAno: {} })
  expect(a.texto()).toContain('falta informar o preço')
  await a.clicar('Não se aplica nesta casa')
  expect(a.salvarConfig).toHaveBeenLastCalledWith('ficticia', 'casa_custo', { usaGas: false, doAno: {} })
  expect(a.salvarConfig.mock.calls.every(c => c[1] === 'casa_custo')).toBe(true)
})

it('IPTU só entra depois que o casal diz que é da casa', async () => {
  const a = await montar()
  expect(a.texto()).not.toContain('Fora das semanas')
  await a.clicar('É da casa')
  expect(a.salvarConfig).toHaveBeenCalledWith('ficticia', 'casa_custo', { usaGas: false, doAno: { a1: true } })
  expect(a.texto()).toContain('Fora das semanas: R$ 100')
  expect(a.texto()).toContain('R$ 4.760 em janeiro')
})

it('sem dado: diz o que falta e onde informar, sem mostrar zero', async () => {
  const a = await montar({ config: {} })
  expect(a.texto()).toMatch(/Condomínio: o valor por mês e o dia/)
  expect(a.box.buscar(n => n.getAttribute('href') === '#/escritorio?f=contador')).toHaveLength(1)
  expect(a.texto()).not.toMatch(/R\$ 0(?!,|\d)/)
  await a.clicar('Abrir Folha')
  expect(a.abrir).toHaveBeenCalledWith('folha')
})

it('leitura que falha avisa e não mostra conta pela metade', async () => {
  const a = await montar({ falha: true })
  expect(a.texto()).toContain('Não foi possível buscar os gastos da casa')
  expect(a.texto()).not.toContain('R$')
  await a.clicar('Tentar novamente')
  expect(a.recarregar).toHaveBeenCalled()
})

it('olho fechado: nenhum valor, nome, porcentagem ou gráfico, nem nos rótulos', async () => {
  const a = await montar({ oculto: true })
  await a.clicar('A cada 15 dias')
  await a.clicar('Quanto a casa custa em um ano?')
  expect(a.texto()).toContain('Gráfico escondido.')
  expect(a.texto()).not.toMatch(/R\$\s?\d|\d%|4\.660|Diarista|Condomínio|Pessoa Inventada/)
  const rotulos = a.box.buscar(n => !!n.getAttribute('aria-label')).map(n => n.getAttribute('aria-label'))
  expect(rotulos.join(' ')).not.toMatch(/Diarista|IPTU|\d/)
})

it.each(['equipe', 'pessoa'])('%s não vê a parte Custo e não busca nenhum valor', async papel => {
  const direto = await montar({ papel })
  expect(direto.texto()).toBe('')
  expect(direto.lidas()).toEqual([])
  expect(direto.futuroEntradas).not.toHaveBeenCalled()

  const a = await montar({ papel, casa: true })
  expect(a.box.buscar(n => n.tagName === 'BUTTON' && n.textContent === 'Custo')).toHaveLength(0)
  expect(a.texto()).not.toContain('Quanto custa a casa')
  for (const chave of ['contas_fixas', 'contas_ano', 'casa_prestadores', 'casa_custo'])
    expect(a.lidas()).not.toContain(chave)
  expect(a.futuroEntradas).not.toHaveBeenCalled()
})

it('na aba Casa, o casal abre o Custo e as outras partes continuam lá', async () => {
  const a = await montar({ casa: true })
  const partes = a.box.buscar(n => n.getAttribute('aria-label') === 'Parte da casa')[0]
  expect(partes.buscar(n => n.tagName === 'BUTTON').map(n => n.textContent)).toEqual([
    'Feira',
    'Serviços',
    'Gás',
    'Folha',
    'Custo',
  ])
  expect(a.texto()).toContain('Quanto custa a casa em janeiro')
  await a.clicar('Gás')
  expect(a.texto()).toContain('Troquei hoje')
})

it('conta de outro lugar: o casal tira pelo mesmo botão, e pode voltar atrás', async () => {
  const fixas = [
    { id: 'c1', nome: 'Luz', valor: 360, dia: 8 },
    { id: 'c9', nome: 'Luz da praia', valor: 90, dia: 9 },
  ]
  const a = await montar({ config: { contas_fixas: fixas } })
  const escolha = () => a.box.buscar(n => n.getAttribute('aria-label') === 'Luz da praia é da casa?')[0]
  const tocar = async (t: string) => {
    await act(async () =>
      escolha()
        .buscar(n => n.tagName === 'BUTTON' && n.textContent === t)[0]
        .click(),
    )
    await act(async () => {})
  }
  // 4 feiras de 600, mais 360 e 90
  expect(a.texto()).toContain('R$ 2.850 em janeiro')
  await tocar('Não é da casa')
  expect(a.salvarConfig).toHaveBeenLastCalledWith('ficticia', 'casa_custo', { usaGas: false, doAno: { c9: false } })
  expect(a.texto()).toContain('R$ 2.760 em janeiro')
  await tocar('É da casa')
  expect(a.texto()).toContain('R$ 2.850 em janeiro')
})

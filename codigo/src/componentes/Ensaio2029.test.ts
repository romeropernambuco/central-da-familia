import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import type { Api } from '../api/tipos'
import { apiExemplo } from '../api/exemplo'
import type { FuturoEntrada } from '../lib/futuro'
import { mesesFechados } from '../lib/provaDoGasto'
import { DocumentoTeste, NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { RumoA2029 } from './RumoA2029'
import { AVISO_USAR_NUMERO } from './useEnsaio2029'

// Família inventada. Hoje é 15/01/2027; gasta R$ 10.000 por mês de verdade e digitou R$ 13.000 para 2029.
const HOJE = '2027-01-15'
const roots: Root[] = []
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${HOJE}T15:00:00Z`))
})
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as any

const entrada = (): FuturoEntrada => ({
  hoje: HOJE,
  saldo_caixa: 360_000_000,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [],
  imoveis: [],
  parametros: {
    mes_base: '2027-01',
    virada: '2029-01',
    gasto_2029_hoje: 1_300_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2027: '0.04', 2028: '0.04' },
    aliq_proj: '0.225',
    aliq_renda: '0.15',
    aliq_aluguel: '0.275',
    piso_meses: 6,
    teto_mes: 1_000_000,
    mes_reajuste: 1,
  },
})
/** 10 gastos de R$ 1.000 em cada mês fechado pedido */
const gastos = (meses: string[]) => (mes: string) =>
  meses.includes(mes)
    ? Array.from({ length: 10 }, (_, i) => ({
        id: `${mes}-${i}`,
        envelope_id: 'e',
        cartao_id: null,
        valor: 1_000,
        data: `${mes}-${String(i + 1).padStart(2, '0')}`,
        descricao: 'Mercado fictício',
        apagado_em: null,
        criado_em: `${mes}-01`,
      }))
    : []

async function montar(
  o: {
    meses?: string[]
    ctx?: Partial<Ctx>
    modo?: 'real' | 'exemplo'
    mesa?: boolean
    config?: Record<string, unknown>
    confirmar?: string[]
    falha?: boolean
  } = {},
) {
  const doc = new DocumentoTeste()
  const janela = Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', janela)
  vi.stubGlobal('location', { hash: '#/planejamento', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const guardado = new Map<string, unknown>(Object.entries(o.config ?? {}))
  const doMes = gastos(o.meses ?? mesesFechados(HOJE))
  const lancamentos = vi.fn(async (_f: string, mes: string) => {
    if (o.falha) throw new Error('sem rede')
    return doMes(mes)
  })
  const config = vi.fn(async (_f: string, k: string, padrao: unknown) => (guardado.has(k) ? guardado.get(k) : padrao))
  const salvarConfig = vi.fn(async (_f: string, k: string, v: unknown) => void guardado.set(k, v))
  const objetivoSalvar = vi.fn()
  const api = {
    ...apiExemplo,
    modo: o.modo ?? 'real',
    // o app de verdade não tem meses inventados
    ...(o.modo === 'exemplo' ? {} : { historicoDoEnsaio: undefined }),
    config,
    salvarConfig,
    lancamentos,
    objetivoSalvar,
    futuroEntradas: async () => ({ entrada: entrada(), confirmar: o.confirmar ?? [] }),
    membros: async () => [],
    desejos: async () => [],
  } as unknown as Api
  const base = {
    api,
    familia: { id: `familia-${Math.random()}`, membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async (f: () => Promise<unknown>) => {
      await f()
      return true
    },
    ...o.ctx,
  }
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  const desenhar = (mais: object = {}) =>
    act(async () =>
      root.render(
        createElement(
          ContextoApp.Provider,
          { value: { ...base, ...mais } as unknown as Ctx },
          createElement(RumoA2029, { mesa: o.mesa ?? true }),
        ),
      ),
    )
  await desenhar()
  const bloco = () => box.buscar(n => n.getAttribute('data-bloco') === 'ensaio-2029')[0]
  const parte = (p: string) => bloco().buscar(n => n.getAttribute('data-parte') === p)[0]
  const texto = (n: NoTeste = bloco()) => n.textContent.replace(/\s+/g, ' ')
  const botao = (t: string) => bloco().buscar(n => n.tagName === 'BUTTON' && n.textContent.includes(t))[0]
  const campo = (rotulo: string) =>
    bloco().buscar(n => ['INPUT', 'SELECT'].includes(n.tagName) && !!n.getAttribute('aria-label')?.includes(rotulo))[0]
  const tocar = async (n: NoTeste) => act(async () => n.click())
  const digitar = async (rotulo: string, valor: string) =>
    act(async () => props(campo(rotulo)).onChange({ target: { value: valor } }))
  const esperar = async (t: string) =>
    vi.waitFor(async () => {
      await act(async () => {})
      expect(texto()).toContain(t)
    }, 5_000)
  return {
    box,
    bloco,
    parte,
    texto,
    botao,
    campo,
    tocar,
    digitar,
    esperar,
    desenhar,
    janela,
    lancamentos,
    config,
    salvarConfig,
    objetivoSalvar,
    guardado,
  }
}

it('compara o número digitado com o gasto de verdade, em valor e % juntos', async () => {
  const a = await montar()
  await a.esperar('Vocês gastam de verdade')
  const t = a.texto(a.parte('prova'))
  expect(t).toMatch(/gastam de verdade R\$\s?10\.000 por mês/)
  expect(t).toContain('Média de 12 meses fechados')
  expect(t).toMatch(/número digitado para 2029 é R\$\s?13\.000/)
  expect(t).toMatch(/R\$\s?3\.000 \(23,1%\) menor/)
})

it('com menos de 3 meses de dado diz "ainda é cedo" e não mostra diferença nem sugestão', async () => {
  const a = await montar({ meses: ['2026-11', '2026-12'] })
  await a.esperar('Ainda é cedo')
  expect(a.texto()).toContain('Há 2 meses fechados')
  expect(a.texto()).not.toMatch(/maior|menor|Número sugerido|Usar este número/)
})

it('campo de 2029 vazio: mostra o gasto de verdade e avisa que não há número, sem comparar', async () => {
  const a = await montar({ confirmar: ['gasto por mês em 2029 (por ora, o limite do mês de hoje)'] })
  await a.esperar('Vocês gastam de verdade')
  expect(a.texto(a.parte('prova'))).toContain('Ainda não há número digitado para 2029')
  expect(a.texto(a.parte('prova'))).not.toMatch(/maior|menor/)
})

it('a leitura dos gastos falhou: avisa e deixa tentar de novo, sem mostrar zero', async () => {
  const a = await montar({ falha: true })
  await a.esperar('Não deu para conferir os gastos agora')
  expect(a.botao('Tentar de novo')).toBeTruthy()
  expect(a.texto(a.parte('prova'))).not.toContain('R$')
})

it('olho fechado esconde tudo: valor, %, nome de item e mês do ensaio; ao abrir, volta', async () => {
  const config = {
    virada_2029: [{ id: 'a', nome: 'Gasolina fictícia', valor: 2_000, tipo: 'some' }],
    ensaio_2029: [{ id: 'x', mes: '2027-03', salario: 1_000_000, criado_em: HOJE }],
  }
  const a = await montar({ config })
  await a.esperar('Gasolina fictícia')
  expect(a.texto()).toContain('março de 2027')
  await a.desenhar({ oculto: true })
  // o título "Ensaio de 2029" fica; todo o resto some
  const fechado = a.texto().replace('Ensaio de 2029', '')
  expect(fechado).toContain('Ensaio e valores escondidos.')
  expect(fechado).not.toMatch(/R\$|%|\d{2,}|Gasolina|março/)
  expect(a.bloco().buscar(n => /Gasolina|\d{3}/.test(n.getAttribute('aria-label') ?? ''))).toHaveLength(0)
  await a.desenhar({ oculto: false })
  expect(a.texto()).toContain('Gasolina fictícia')
})

it.each(['pessoa', 'equipe'])('papel %s: o Ensaio não aparece e nenhum gasto, lista ou ensaio é lido', async papel => {
  const a = await montar({
    ctx: { familia: { id: 'f', membroId: 'm', membroNome: 'Teste', papel, nome: 'Teste' } } as unknown as Partial<Ctx>,
  })
  await act(async () => {})
  expect(a.bloco()).toBeUndefined()
  expect(a.lancamentos).not.toHaveBeenCalled()
  expect(a.config.mock.calls.map(c => c[1])).not.toEqual(expect.arrayContaining(['virada_2029']))
  expect(a.config.mock.calls.map(c => c[1])).not.toEqual(expect.arrayContaining(['ensaio_2029']))
})

it('pôr um item na lista grava só a lista e muda o número sugerido; tirar desfaz', async () => {
  const a = await montar()
  await a.esperar('Número sugerido')
  expect(a.texto(a.parte('virada'))).toMatch(/Número sugerido: R\$\s?10\.000 por mês/)
  expect(a.botao('Pôr na lista').getAttribute('disabled')).not.toBeNull()
  await a.digitar('Nome do gasto', 'Gasolina fictícia')
  await a.digitar('Valor por mês', '2000')
  await a.tocar(a.botao('Pôr na lista'))
  await a.esperar('Gasolina fictícia')
  expect(a.salvarConfig).toHaveBeenCalledTimes(1)
  expect(a.salvarConfig.mock.calls[0][1]).toBe('virada_2029')
  expect(a.salvarConfig.mock.calls[0][2]).toEqual([
    { id: expect.any(String), nome: 'Gasolina fictícia', valor: 2_000, tipo: 'some' },
  ])
  const t = a.texto(a.parte('virada'))
  expect(t).toMatch(/Número sugerido: R\$\s?8\.000 por mês/)
  expect(t).toMatch(/menos R\$\s?2\.000 \(20% do gasto de verdade\)/)
  expect(t).toMatch(/R\$\s?5\.000 \(38,5%\) a menos/)
  expect(t).toContain('Efeito em 2029')
  await a.tocar(a.bloco().buscar(n => n.getAttribute('aria-label') === 'Tirar da lista. Gasolina fictícia')[0])
  await a.esperar('Número sugerido: R$')
  expect(a.salvarConfig.mock.calls[1][2]).toEqual([])
  expect(a.objetivoSalvar).not.toHaveBeenCalled()
})

it('"Usar este número" só avisa a tela de Parâmetros, em centavos, e não grava o objetivo', async () => {
  const a = await montar({
    config: { virada_2029: [{ id: 'a', nome: 'Gasolina fictícia', valor: 2_000, tipo: 'some' }] },
  })
  await a.esperar('Usar este número')
  const avisos: unknown[] = []
  a.janela.addEventListener(AVISO_USAR_NUMERO, e => avisos.push((e as CustomEvent).detail))
  await a.tocar(a.botao('Usar este número'))
  expect(avisos).toEqual([800_000])
  expect(a.texto()).toContain('Só vale depois de Salvar o objetivo')
  expect(a.objetivoSalvar).not.toHaveBeenCalled()
  expect(a.salvarConfig).not.toHaveBeenCalled()
})

it('lista guardada com defeito: avisa, não sugere e não grava por cima', async () => {
  const a = await montar({ config: { virada_2029: [{ id: 'a', nome: 'X', valor: 'abc', tipo: 'some' }] } })
  await a.esperar('A lista guardada veio com defeito')
  expect(a.texto()).not.toMatch(/Número sugerido|Pôr na lista/)
  expect(a.salvarConfig).not.toHaveBeenCalled()
})

it('marcar o ensaio grava o mês e o salário de 2029 a preços daquele mês; desmarcar tira', async () => {
  const a = await montar()
  await a.esperar('Que tal viver um mês com o salário de 2029?')
  await act(async () => props(a.campo('Mês do ensaio')).onChange({ target: { value: '2027-03' } }))
  await a.tocar(a.botao('Marcar o ensaio'))
  await a.esperar('Ensaio marcado para março de 2027')
  const [, chave, lista] = a.salvarConfig.mock.calls[0] as [string, string, { mes: string; salario: number }[]]
  expect(chave).toBe('ensaio_2029')
  expect(lista).toHaveLength(1)
  expect(lista[0].mes).toBe('2027-03')
  expect(Number.isInteger(lista[0].salario) && lista[0].salario > 0).toBe(true)
  expect(a.texto(a.parte('mes'))).toContain('Faltam 45 dias')
  await a.tocar(a.botao('Desmarcar'))
  await a.esperar('Que tal viver um mês')
  expect(a.salvarConfig.mock.calls[1][2]).toEqual([])
})

it('ensaio em andamento: quanto já gastou, quanto resta e o ritmo, com valor e %', async () => {
  const a = await montar({
    meses: [...mesesFechados(HOJE), '2027-01'],
    config: { ensaio_2029: [{ id: 'x', mes: '2027-01', salario: 2_000_000, criado_em: '2026-12-20' }] },
  })
  await a.esperar('Já gastaram')
  const t = a.texto(a.parte('mes'))
  expect(t).toMatch(/Já gastaram R\$\s?10\.000 \(50%\)/)
  expect(t).toMatch(/Restam R\$\s?10\.000 \(50%\)/)
  expect(t).toMatch(/Dá R\$\s?588,23 por dia até o fim do mês \(17 dias\)/)
  expect(t).toMatch(/fecha em R\$\s?20\.666,67 \(103,3% do salário\)/)
})

it('ensaio encerrado: diz se passou ou quanto faltou; sem gasto anotado, não diz "passou"', async () => {
  const fim = { ensaio_2029: [{ id: 'x', mes: '2026-12', salario: 900_000, criado_em: '2026-11-20' }] }
  const a = await montar({ config: fim })
  await a.esperar('Não passou desta vez')
  expect(a.texto(a.parte('mes'))).toMatch(/Faltaram R\$\s?1\.000 \(11,1%\)/)
  const b = await montar({ config: fim, meses: mesesFechados(HOJE).slice(0, 11) })
  await b.esperar('Não dá para dizer se passou')
  expect(b.texto(b.parte('mes'))).not.toContain('Passou')
})

it('modo exemplo: usa o histórico inventado do Ensaio, com a etiqueta, e só lê do app o mês de hoje', async () => {
  const a = await montar({ modo: 'exemplo' })
  await a.esperar('Vocês gastam de verdade')
  expect(a.texto()).toContain('Simulação de exemplo')
  expect(a.texto(a.parte('prova'))).toContain('Média de 12 meses fechados')
  expect(a.lancamentos.mock.calls.map(c => c[1])).toEqual(['2027-01'])
})

it('o Ensaio não muda a resposta do Rumo a 2029', async () => {
  const sem = await montar({ mesa: false })
  const com = await montar()
  await com.esperar('Vocês gastam de verdade')
  const rumo = (x: typeof sem) => x.box.buscar(n => n.getAttribute('class') === 'rumo-resposta')[0].textContent
  expect(sem.bloco()).toBeUndefined()
  expect(rumo(com)).toBe(rumo(sem))
  expect(rumo(com)).toMatch(/por mês/)
})

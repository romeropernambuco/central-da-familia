import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ContextoApp, type Ctx } from '../app/contexto'
import type { Api } from '../api/tipos'
import { apiExemplo } from '../api/exemplo'
import { futuro, type FuturoEntrada } from '../lib/futuro'
import { quantoCabe, testarResistencia } from '../lib/resistencia2029'
import { DocumentoTeste, NoTeste } from '../telas/escritorio/numeros.dom-teste'
import { RumoA2029 } from './RumoA2029'

const roots: Root[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  vi.unstubAllGlobals()
})
const props = (n: NoTeste) => Object.entries(n).find(([k]) => k.startsWith('__reactProps'))![1] as any

function entrada(gasto: number, comImovel = true): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 360_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: comImovel
      ? [
          {
            id: 'A',
            dono: 'Teste',
            apelido: 'Imóvel fictício',
            valor: 80_000_000,
            uso: 'aluga',
            aluguel_bruto: 1_650_000,
            custos_mes: 200_000,
            vacancia: '0',
            tem_contrato: true,
            contrato_ate: '2030-12',
            venda_valor: null,
            venda_mes: null,
            venda_contrato: false,
          },
        ]
      : [],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: gasto,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      aliq_renda: '0.15',
      aliq_aluguel: '0.275',
      piso_meses: 6,
      teto_mes: 1_000_000,
      mes_reajuste: 1,
    },
  }
}

async function montar(e: FuturoEntrada, extra: Partial<Ctx> = {}, el?: ReactElement) {
  const doc = new DocumentoTeste()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', Object.assign(new EventTarget(), { document: doc, HTMLIFrameElement: class {} }))
  vi.stubGlobal('location', { hash: '#/planejamento', search: '', pathname: '/' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const api = {
    ...apiExemplo,
    config: async (_f: string, _k: string, padrao: unknown) => padrao,
    futuroEntradas: async () => ({ entrada: e, confirmar: [] }),
    membros: async () => [],
  } as unknown as Api
  const ctx = {
    api,
    familia: { id: 'familia-ficticia', membroId: 'm', membroNome: 'Teste', papel: 'casal', nome: 'Teste' },
    versao: 0,
    oculto: false,
    toast() {},
    recarregar: async () => {},
    tentar: async () => true,
    ...extra,
  } as unknown as Ctx
  const box = doc.createElement('div')
  doc.body.appendChild(box)
  const root = createRoot(box as unknown as HTMLElement)
  roots.push(root)
  await act(async () =>
    root.render(
      createElement(ContextoApp.Provider, { value: ctx }, el ?? createElement(RumoA2029, { resistencia: true })),
    ),
  )
  const bloco = () => box.buscar(n => n.getAttribute('data-bloco') === 'resistencia2029')[0]
  const texto = () => bloco().textContent.replace(/\s+/g, ' ')
  const tocar = async (rotulo: string) =>
    act(async () =>
      bloco()
        .buscar(n => n.tagName === 'BUTTON' && n.textContent.includes(rotulo))[0]
        .click(),
    )
  const mexer = async (rotulo: string, valor: number) => {
    const campo = bloco().buscar(n => n.tagName === 'LABEL' && n.textContent.includes(rotulo))[0]
    await act(async () =>
      props(campo.buscar(n => n.tagName === 'INPUT')[0]).onChange({ target: { value: String(valor) } }),
    )
  }
  const resultado = () => bloco().buscar(n => n.getAttribute('role') === 'status')[0].textContent
  return { box, bloco, texto, tocar, mexer, resultado }
}
const emReais = (centavos: number) => Math.floor(centavos / 100).toLocaleString('pt-BR')

it('mostra quanto cabe e a dupla que derruba, com os números da conta', async () => {
  const e = entrada(1_700_000)
  const r = testarResistencia(e)
  const a = await montar(e)
  expect(r.situacao).toBe('dupla')
  expect(a.texto()).toContain(emReais(quantoCabe(futuro(e), e)))
  expect(a.texto()).toContain('Aguenta qualquer problema pequeno sozinho')
  expect(a.texto()).toContain('Estimativa')
})

it('mexer num controle muda o resultado e "Voltar ao plano" desfaz', async () => {
  const a = await montar(entrada(1_700_000))
  const antes = a.resultado()
  expect(antes).toContain('Fecha')
  expect(a.bloco().buscar(n => n.tagName === 'POLYLINE')).toHaveLength(1)
  await a.mexer('Gasto da família', 30)
  await a.mexer('Juros por ano', -4)
  expect(a.resultado()).toContain('Não fecha')
  expect(a.texto()).toContain('30% maior')
  expect(a.texto()).toContain('4 pontos a menos')
  expect(a.bloco().buscar(n => n.tagName === 'POLYLINE')).toHaveLength(2)
  await a.tocar('Voltar ao plano')
  expect(a.resultado()).toBe(antes)
})

it('as três perguntas respondem', async () => {
  const a = await montar(entrada(4_000_000))
  expect(a.texto()).toContain('Hoje a conta ainda não fecha')
  await a.tocar('Quanto cabe?')
  expect(a.texto()).toContain('No plano de hoje, cabem até')
  await a.tocar('O que derruba 2029?')
  expect(a.texto()).toContain('sem o que você mexeu nos controles')
  await a.tocar('Qual a menor mudança')
  expect(a.texto()).toContain('fecha a conta com a margem inteira')
})

it('família sem imóvel alugado não vê o controle de imóvel vazio', async () => {
  const a = await montar(entrada(1_000_000, false))
  expect(a.bloco().buscar(n => n.tagName === 'INPUT')).toHaveLength(3)
  expect(a.texto()).not.toContain('Imóveis alugados vazios')
})

it('sem o gasto de 2029, o bloco não aparece e o cartão continua pedindo o gasto', async () => {
  const a = await montar(entrada(0))
  expect(a.bloco()).toBeUndefined()
  expect(a.box.textContent).toContain('Informe o gasto necessário')
})

it('olho fechado: o bloco some inteiro', async () => {
  const a = await montar(entrada(1_700_000), { oculto: true })
  expect(a.bloco()).toBeUndefined()
  expect(a.box.textContent).not.toMatch(/\d%|R\$ ?\d/)
})

it.each(['pessoa', 'equipe'])('papel %s não vê o bloco', async papel => {
  const a = await montar(entrada(1_700_000), { familia: { id: 'f', papel } as Ctx['familia'] })
  expect(a.box.textContent).toBe('')
})

it('só aparece onde a tela liga: o Painel do dono e o resumo seguem iguais', async () => {
  const e = entrada(1_700_000)
  expect((await montar(e, {}, createElement(RumoA2029, { oficial: true }))).bloco()).toBeUndefined()
  expect((await montar(e, {}, createElement(RumoA2029, { compacto: true, resistencia: true }))).bloco()).toBeUndefined()
})
